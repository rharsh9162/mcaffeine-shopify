import { decryptSecret } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';

const EVENTS_QUERY = `
  query GetRecentStoreEvents($first: Int!) {
    events(first: $first, sortKey: CREATED_AT, reverse: true) {
      edges {
        node {
          id
          createdAt
          message
          attributeToUser
          attributeToApp
          appTitle
          ... on BasicEvent {
            action
            subjectType
          }
        }
      }
    }
  }
`;

const RESOURCE_TO_SUBJECT_TYPE = {
  product: 'PRODUCT',
  collection: 'COLLECTION',
  discount: 'PRICE_RULE',
  theme: 'THEME',
  page: 'PAGE',
  article: 'ARTICLE',
};

function extractActorFromMessage(message) {
  if (!message) return null;
  // Shopify BasicEvent messages sometimes end with "by <Name>." when triggered by staff
  const match = String(message).match(/\bby\s+([A-Z][A-Za-z0-9 .'-]{1,60}?)\.?$/);
  return match ? match[1].trim() : null;
}

/**
 * Resolves actor attribution strictly from verified event sources.
 * Never assumes store owner when actor metadata is missing.
 */
export function createActorEnricher(config, { fetchFn = fetch } = {}) {
  async function resolveActor({ store, normalizedEvent, payload }) {
    // 1. Explicit CI/CD deployment pipeline attribution
    if (normalizedEvent.source === 'ci_cd_pipeline') {
      const author = payload.author || payload.actor_name;
      if (author) {
        return {
          actorId: payload.author_email || payload.actor_id || null,
          actorName: String(author),
          actorType: 'deployment_system',
          attributionComplete: true,
          enrichmentNote: 'Attributed via signed CI/CD deployment webhook',
        };
      }
      return {
        actorId: null,
        actorName: 'CI/CD Pipeline (author omitted)',
        actorType: 'deployment_system',
        attributionComplete: false,
        enrichmentNote: 'Deployment webhook did not specify commit author',
      };
    }

    // 2. Optional Shopify Admin GraphQL Events enrichment when store token is stored
    const encryptedToken = store?.encryptedToken ?? store?.encrypted_token;
    const shopDomain = store?.shopDomain ?? store?.shop_domain;
    const apiVersion = store?.apiVersion ?? store?.api_version ?? config.shopifyApiVersion;

    if (config.enableEventEnrichment && encryptedToken && config.encryptionKey) {
      try {
        const accessToken = decryptSecret(encryptedToken, config.encryptionKey);
        const endpoint = `https://${shopDomain}/admin/api/${apiVersion}/graphql.json`;

        const resp = await fetchFn(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Access-Token': accessToken,
          },
          body: JSON.stringify({ query: EVENTS_QUERY, variables: { first: 15 } }),
        });

        if (resp.ok) {
          const json = await resp.json();
          const edges = json?.data?.events?.edges || [];
          const expectedSubject = RESOURCE_TO_SUBJECT_TYPE[normalizedEvent.resourceType];
          const targetMs = new Date(normalizedEvent.eventTimestampUtc).getTime();

          const matched = edges
            .map((e) => e.node)
            .find((ev) => {
              const evMs = new Date(ev.createdAt).getTime();
              const closeInTime = Math.abs(evMs - targetMs) <= 90_000;
              const subjectMatches = !expectedSubject || !ev.subjectType || ev.subjectType === expectedSubject;
              return closeInTime && subjectMatches;
            });

          if (matched) {
            if (matched.attributeToApp && matched.appTitle) {
              return {
                actorId: matched.id,
                actorName: matched.appTitle,
                actorType: 'app',
                attributionComplete: true,
                enrichmentNote: `Enriched via Shopify GraphQL Event (${matched.id})`,
              };
            }
            if (matched.attributeToUser) {
              const extractedName = extractActorFromMessage(matched.message);
              return {
                actorId: matched.id,
                actorName: extractedName || 'Shopify Admin Staff (exact user not exposed by API)',
                actorType: 'human_staff',
                attributionComplete: Boolean(extractedName),
                enrichmentNote: `Enriched via Shopify GraphQL Event (${matched.id})`,
              };
            }
          }
        }
      } catch (err) {
        logger.warn('Shopify Events enrichment failed; falling back to unknown actor', {
          shopDomain: store?.shop_domain,
          error: err.message,
        });
      }
    }

    // 3. Explicit unknown attribution when webhook lacks user metadata
    return {
      actorId: null,
      actorName: 'Unknown / not supplied by event source',
      actorType: 'unknown',
      attributionComplete: false,
      enrichmentNote: 'Ordinary Shopify resource webhooks do not include initiating human user identity',
    };
  }

  return { resolveActor };
}
