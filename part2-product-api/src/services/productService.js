import { randomUUID } from 'node:crypto';
import { loadGraphqlOperation } from '../utils/graphqlLoader.js';
import { toShopifyGid } from '../utils/shopifyId.js';
import { ShopifyApiError } from './shopifyClient.js';

function assertNoUserErrors(resultObj, context) {
  const errors = resultObj?.userErrors;
  if (Array.isArray(errors) && errors.length > 0) {
    throw new ShopifyApiError(`${context}: ${errors.map((e) => e.message).join('; ')}`, {
      statusCode: 422,
      code: 'SHOPIFY_USER_ERROR',
      details: errors,
    });
  }
}

function formatProduct(product) {
  if (!product) return null;
  const variants = (product.variants?.nodes || []).map((v) => ({
    id: v.id,
    title: v.title,
    sku: v.sku,
    price: v.price,
    compareAtPrice: v.compareAtPrice,
    inventoryQuantity: v.inventoryQuantity,
    inventoryItemId: v.inventoryItem?.id ?? null,
    tracked: v.inventoryItem?.tracked ?? null,
    inventoryLevels: (v.inventoryItem?.inventoryLevels?.nodes || []).map((lvl) => ({
      id: lvl.id,
      locationId: lvl.location?.id,
      locationName: lvl.location?.name,
      available: lvl.quantities?.find((q) => q.name === 'available')?.quantity ?? null,
    })),
  }));

  return {
    id: product.id,
    title: product.title,
    handle: product.handle,
    description: product.description ?? null,
    descriptionHtml: product.descriptionHtml ?? null,
    status: product.status,
    vendor: product.vendor,
    productType: product.productType,
    tags: product.tags || [],
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    variants,
  };
}

export function createProductService(shopifyClient, config) {
  let cachedDefaultLocationId = config.defaultLocationId
    ? toShopifyGid('Location', config.defaultLocationId)
    : '';

  async function resolveLocationId(requestedLocationId) {
    if (requestedLocationId) {
      return toShopifyGid('Location', requestedLocationId);
    }
    if (cachedDefaultLocationId) {
      return cachedDefaultLocationId;
    }

    const query = loadGraphqlOperation('inventory.graphql', 'GetLocations');
    const { data } = await shopifyClient.graphql(query, { first: 10 }, { operationName: 'GetLocations' });
    const locations = data?.locations?.nodes || [];
    const primary = locations.find((l) => l.isActive && l.fulfillsOnlineOrders)
      || locations.find((l) => l.isActive)
      || locations[0];

    if (!primary) {
      throw new ShopifyApiError('No active Shopify location found for inventory updates', {
        statusCode: 400,
        code: 'NO_ACTIVE_LOCATION',
      });
    }

    cachedDefaultLocationId = primary.id;
    return cachedDefaultLocationId;
  }

  async function getProductById(productId) {
    const gid = toShopifyGid('Product', productId);
    const query = loadGraphqlOperation('products.graphql', 'GetProductById');
    const { data } = await shopifyClient.graphql(query, { id: gid }, { operationName: 'GetProductById' });
    return data?.product ?? null;
  }

  async function listProducts({ limit = 20, after = null, status = null, search = null } = {}) {
    const queryParts = [];
    if (status) queryParts.push(`status:${status.toLowerCase()}`);
    if (search) queryParts.push(search);
    const queryFilter = queryParts.length > 0 ? queryParts.join(' AND ') : null;

    const query = loadGraphqlOperation('products.graphql', 'GetProducts');
    const { data, cost } = await shopifyClient.graphql(
      query,
      { first: limit, after: after || null, query: queryFilter },
      { operationName: 'GetProducts' }
    );

    const connection = data?.products;
    return {
      products: (connection?.edges || []).map((edge) => ({
        cursor: edge.cursor,
        ...formatProduct(edge.node),
      })),
      pageInfo: connection?.pageInfo ?? {
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: null,
        endCursor: null,
      },
      apiCost: cost?.requestedQueryCost ?? null,
    };
  }

  async function ensureInventoryLevelAndSet({
    inventoryItemId,
    locationId,
    quantity,
    changeFromQuantity = null,
    reason = 'correction',
  }) {
    const itemGid = toShopifyGid('InventoryItem', inventoryItemId);
    const locGid = await resolveLocationId(locationId);

    const setMutation = loadGraphqlOperation('inventory.graphql', 'SetInventoryQuantities');
    const idempotencyKey = randomUUID();

    try {
      const { data } = await shopifyClient.graphql(
        setMutation,
        {
          idempotencyKey,
          input: {
            name: 'available',
            reason,
            quantities: [
              {
                inventoryItemId: itemGid,
                locationId: locGid,
                quantity,
                changeFromQuantity,
              },
            ],
          },
        },
        { operationName: 'SetInventoryQuantities' }
      );
      assertNoUserErrors(data?.inventorySetQuantities, 'Inventory update failed');
      return data.inventorySetQuantities.inventoryAdjustmentGroup;
    } catch (err) {
      // If item is not yet stocked/activated at this location, activate it with the desired quantity.
      const notStocked = err?.details?.some?.(
        (d) => /not stocked|not active|inventory level/i.test(d?.message || '')
      );
      if (!notStocked) throw err;

      const activateMutation = loadGraphqlOperation('inventory.graphql', 'ActivateInventoryItem');
      const { data: actData } = await shopifyClient.graphql(
        activateMutation,
        {
          inventoryItemId: itemGid,
          locationId: locGid,
          available: quantity,
          idempotencyKey: randomUUID(),
        },
        { operationName: 'ActivateInventoryItem' }
      );
      assertNoUserErrors(actData?.inventoryActivate, 'Inventory activation failed');
      return actData.inventoryActivate.inventoryLevel;
    }
  }

  async function adjustInventoryQuantity({
    inventoryItemId,
    locationId,
    delta,
    reason = 'correction',
  }) {
    const itemGid = toShopifyGid('InventoryItem', inventoryItemId);
    const locGid = await resolveLocationId(locationId);
    const adjustMutation = loadGraphqlOperation('inventory.graphql', 'AdjustInventoryQuantities');

    const { data } = await shopifyClient.graphql(
      adjustMutation,
      {
        idempotencyKey: randomUUID(),
        input: {
          name: 'available',
          reason,
          changes: [
            {
              delta,
              inventoryItemId: itemGid,
              locationId: locGid,
            },
          ],
        },
      },
      { operationName: 'AdjustInventoryQuantities' }
    );
    assertNoUserErrors(data?.inventoryAdjustQuantities, 'Inventory adjustment failed');
    return data.inventoryAdjustQuantities.inventoryAdjustmentGroup;
  }

  async function createProduct(payload) {
    const productInput = {
      title: payload.title,
      ...(payload.descriptionHtml !== undefined && { descriptionHtml: payload.descriptionHtml }),
      ...(payload.vendor !== undefined && { vendor: payload.vendor }),
      ...(payload.productType !== undefined && { productType: payload.productType }),
      ...(payload.tags !== undefined && { tags: payload.tags }),
      ...(payload.status !== undefined && { status: payload.status }),
      ...(payload.productOptions !== undefined && { productOptions: payload.productOptions }),
    };

    const createMutation = loadGraphqlOperation('products.graphql', 'CreateProduct');
    const { data: createData } = await shopifyClient.graphql(
      createMutation,
      { product: productInput },
      { operationName: 'CreateProduct' }
    );
    assertNoUserErrors(createData?.productCreate, 'Product creation failed');

    const createdProduct = createData.productCreate.product;
    const defaultVariant = createdProduct.variants?.nodes?.[0];

    // Configure variants (multi-variant bulk create OR update the auto-created default variant)
    const variantsInput = Array.isArray(payload.variants) && payload.variants.length > 0
      ? payload.variants
      : (payload.price !== undefined || payload.sku !== undefined || payload.compareAtPrice !== undefined || payload.inventoryQuantity !== undefined)
        ? [{
            price: payload.price,
            compareAtPrice: payload.compareAtPrice,
            sku: payload.sku,
            inventoryQuantity: payload.inventoryQuantity,
            locationId: payload.locationId,
            tracked: payload.tracked ?? true,
          }]
        : [];

    const inventoryResults = [];

    if (variantsInput.length === 1 && !variantsInput[0].optionValues && defaultVariant) {
      const v = variantsInput[0];
      const bulkUpdate = loadGraphqlOperation('products.graphql', 'ProductVariantsBulkUpdate');
      const variantUpdatePayload = {
        id: defaultVariant.id,
        ...(v.price !== undefined && { price: String(v.price) }),
        ...(v.compareAtPrice !== undefined && {
          compareAtPrice: v.compareAtPrice === null ? null : String(v.compareAtPrice),
        }),
        inventoryItem: {
          ...(v.sku !== undefined && { sku: v.sku }),
          tracked: v.tracked ?? true,
        },
      };

      const { data: updateVarData } = await shopifyClient.graphql(
        bulkUpdate,
        { productId: createdProduct.id, variants: [variantUpdatePayload] },
        { operationName: 'ProductVariantsBulkUpdate' }
      );
      assertNoUserErrors(updateVarData?.productVariantsBulkUpdate, 'Default variant update failed');

      if (v.inventoryQuantity !== undefined && defaultVariant.inventoryItem?.id) {
        const inv = await ensureInventoryLevelAndSet({
          inventoryItemId: defaultVariant.inventoryItem.id,
          locationId: v.locationId ?? payload.locationId,
          quantity: v.inventoryQuantity,
        });
        inventoryResults.push(inv);
      }
    } else if (variantsInput.length > 0) {
      const bulkCreate = loadGraphqlOperation('products.graphql', 'ProductVariantsBulkCreate');
      const mapped = variantsInput.map((v) => ({
        ...(v.price !== undefined && { price: String(v.price) }),
        ...(v.compareAtPrice !== undefined && {
          compareAtPrice: v.compareAtPrice === null ? null : String(v.compareAtPrice),
        }),
        ...(v.optionValues !== undefined && { optionValues: v.optionValues }),
        inventoryItem: {
          ...(v.sku !== undefined && { sku: v.sku }),
          tracked: v.tracked ?? true,
        },
      }));

      const { data: createVarData } = await shopifyClient.graphql(
        bulkCreate,
        {
          productId: createdProduct.id,
          variants: mapped,
          strategy: 'REMOVE_STANDALONE_VARIANT',
        },
        { operationName: 'ProductVariantsBulkCreate' }
      );
      assertNoUserErrors(createVarData?.productVariantsBulkCreate, 'Variant creation failed');

      const createdVariants = createVarData.productVariantsBulkCreate.productVariants || [];
      for (let i = 0; i < createdVariants.length; i += 1) {
        const qty = variantsInput[i]?.inventoryQuantity;
        const itemId = createdVariants[i]?.inventoryItem?.id;
        if (qty !== undefined && itemId) {
          const inv = await ensureInventoryLevelAndSet({
            inventoryItemId: itemId,
            locationId: variantsInput[i]?.locationId ?? payload.locationId,
            quantity: qty,
          });
          inventoryResults.push(inv);
        }
      }
    }

    const freshProduct = await getProductById(createdProduct.id);
    return {
      product: formatProduct(freshProduct),
      inventoryUpdates: inventoryResults,
    };
  }

  async function updateProduct(productId, payload) {
    const existing = await getProductById(productId);
    if (!existing) {
      throw new ShopifyApiError(`Product not found: ${productId}`, {
        statusCode: 404,
        code: 'PRODUCT_NOT_FOUND',
      });
    }

    const productGid = existing.id;
    const hasProductFields =
      payload.title !== undefined ||
      payload.descriptionHtml !== undefined ||
      payload.vendor !== undefined ||
      payload.productType !== undefined ||
      payload.tags !== undefined ||
      payload.status !== undefined;

    if (hasProductFields) {
      const updateMutation = loadGraphqlOperation('products.graphql', 'UpdateProduct');
      const productInput = {
        id: productGid,
        ...(payload.title !== undefined && { title: payload.title }),
        ...(payload.descriptionHtml !== undefined && { descriptionHtml: payload.descriptionHtml }),
        ...(payload.vendor !== undefined && { vendor: payload.vendor }),
        ...(payload.productType !== undefined && { productType: payload.productType }),
        ...(payload.tags !== undefined && { tags: payload.tags }),
        ...(payload.status !== undefined && { status: payload.status }),
      };

      const { data: updateData } = await shopifyClient.graphql(
        updateMutation,
        { product: productInput },
        { operationName: 'UpdateProduct' }
      );
      assertNoUserErrors(updateData?.productUpdate, 'Product update failed');
    }

    // Variant price/SKU updates
    const variantUpdates = [];
    if (Array.isArray(payload.variants) && payload.variants.length > 0) {
      for (const v of payload.variants) {
        variantUpdates.push({
          id: toShopifyGid('ProductVariant', v.id),
          ...(v.price !== undefined && { price: String(v.price) }),
          ...(v.compareAtPrice !== undefined && {
            compareAtPrice: v.compareAtPrice === null ? null : String(v.compareAtPrice),
          }),
          ...(v.sku !== undefined && { inventoryItem: { sku: v.sku } }),
        });
      }
    } else if (payload.price !== undefined || payload.compareAtPrice !== undefined || payload.sku !== undefined) {
      const targetVariantId = payload.variantId
        ? toShopifyGid('ProductVariant', payload.variantId)
        : existing.variants?.nodes?.[0]?.id;

      if (!targetVariantId) {
        throw new ShopifyApiError('No target variant found on product to update pricing', {
          statusCode: 400,
          code: 'VARIANT_NOT_FOUND',
        });
      }

      variantUpdates.push({
        id: targetVariantId,
        ...(payload.price !== undefined && { price: String(payload.price) }),
        ...(payload.compareAtPrice !== undefined && {
          compareAtPrice: payload.compareAtPrice === null ? null : String(payload.compareAtPrice),
        }),
        ...(payload.sku !== undefined && { inventoryItem: { sku: payload.sku } }),
      });
    }

    if (variantUpdates.length > 0) {
      const bulkUpdate = loadGraphqlOperation('products.graphql', 'ProductVariantsBulkUpdate');
      const { data: varData } = await shopifyClient.graphql(
        bulkUpdate,
        { productId: productGid, variants: variantUpdates },
        { operationName: 'ProductVariantsBulkUpdate' }
      );
      assertNoUserErrors(varData?.productVariantsBulkUpdate, 'Variant pricing update failed');
    }

    // Inventory updates via InventoryItem + Location context
    const inventoryUpdates = [];
    const invItems = Array.isArray(payload.inventoryUpdates) && payload.inventoryUpdates.length > 0
      ? payload.inventoryUpdates
      : (payload.inventoryQuantity !== undefined || payload.inventoryDelta !== undefined)
        ? [{
            inventoryItemId: payload.inventoryItemId,
            variantId: payload.variantId,
            locationId: payload.locationId,
            quantity: payload.inventoryQuantity,
            delta: payload.inventoryDelta,
            changeFromQuantity: payload.changeFromQuantity ?? null,
            reason: payload.inventoryReason ?? 'correction',
          }]
        : [];

    for (const inv of invItems) {
      let resolvedItemId = inv.inventoryItemId
        ? toShopifyGid('InventoryItem', inv.inventoryItemId)
        : '';

      if (!resolvedItemId) {
        const matchedVariant = inv.variantId
          ? existing.variants?.nodes?.find((v) => v.id === toShopifyGid('ProductVariant', inv.variantId))
          : existing.variants?.nodes?.[0];
        resolvedItemId = matchedVariant?.inventoryItem?.id || '';
      }

      if (!resolvedItemId) {
        throw new ShopifyApiError('Unable to resolve inventoryItemId for inventory update', {
          statusCode: 400,
          code: 'INVENTORY_ITEM_NOT_FOUND',
        });
      }

      if (inv.quantity !== undefined) {
        const result = await ensureInventoryLevelAndSet({
          inventoryItemId: resolvedItemId,
          locationId: inv.locationId,
          quantity: inv.quantity,
          changeFromQuantity: inv.changeFromQuantity ?? null,
          reason: inv.reason ?? 'correction',
        });
        inventoryUpdates.push(result);
      } else if (inv.delta !== undefined) {
        const result = await adjustInventoryQuantity({
          inventoryItemId: resolvedItemId,
          locationId: inv.locationId,
          delta: inv.delta,
          reason: inv.reason ?? 'correction',
        });
        inventoryUpdates.push(result);
      }
    }

    const updated = await getProductById(productGid);
    return {
      product: formatProduct(updated),
      inventoryUpdates,
    };
  }

  return {
    listProducts,
    getProductById,
    createProduct,
    updateProduct,
  };
}
