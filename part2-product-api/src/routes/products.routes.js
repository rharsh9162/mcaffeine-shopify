import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';

const STATUS_ENUM = z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']);

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  after: z.string().min(1).optional(),
  status: z
    .string()
    .transform((v) => v.trim().toUpperCase())
    .pipe(STATUS_ENUM)
    .optional(),
  search: z.string().trim().min(1).max(120).optional(),
});

const variantCreateSchema = z.object({
  price: z.union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/)]),
  compareAtPrice: z
    .union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/), z.null()])
    .optional(),
  sku: z.string().trim().max(100).optional(),
  tracked: z.boolean().optional(),
  inventoryQuantity: z.number().int().min(0).optional(),
  locationId: z.string().trim().min(1).optional(),
  optionValues: z
    .array(
      z.object({
        optionName: z.string().min(1),
        name: z.string().min(1),
      })
    )
    .optional(),
});

const createProductSchema = z.object({
  title: z.string().trim().min(1, 'title is required').max(255),
  descriptionHtml: z.string().optional(),
  vendor: z.string().trim().max(120).optional(),
  productType: z.string().trim().max(120).optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  status: STATUS_ENUM.default('DRAFT'),
  price: z.union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/)]).optional(),
  compareAtPrice: z
    .union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/), z.null()])
    .optional(),
  sku: z.string().trim().max(100).optional(),
  tracked: z.boolean().optional(),
  inventoryQuantity: z.number().int().min(0).optional(),
  locationId: z.string().trim().min(1).optional(),
  productOptions: z
    .array(
      z.object({
        name: z.string().min(1),
        values: z.array(z.object({ name: z.string().min(1) })).min(1),
      })
    )
    .optional(),
  variants: z.array(variantCreateSchema).optional(),
});

const updateProductSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
    descriptionHtml: z.string().optional(),
    vendor: z.string().trim().max(120).optional(),
    productType: z.string().trim().max(120).optional(),
    tags: z.array(z.string().trim()).optional(),
    status: STATUS_ENUM.optional(),
    variantId: z.string().trim().min(1).optional(),
    price: z.union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/)]).optional(),
    compareAtPrice: z
      .union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/), z.null()])
      .optional(),
    sku: z.string().trim().max(100).optional(),
    variants: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          price: z.union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/)]).optional(),
          compareAtPrice: z
            .union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/), z.null()])
            .optional(),
          sku: z.string().trim().max(100).optional(),
        })
      )
      .optional(),
    inventoryItemId: z.string().trim().min(1).optional(),
    locationId: z.string().trim().min(1).optional(),
    inventoryQuantity: z.number().int().min(0).optional(),
    inventoryDelta: z.number().int().optional(),
    changeFromQuantity: z.number().int().nullable().optional(),
    inventoryReason: z.string().trim().min(1).optional(),
    inventoryUpdates: z
      .array(
        z
          .object({
            inventoryItemId: z.string().trim().min(1).optional(),
            variantId: z.string().trim().min(1).optional(),
            locationId: z.string().trim().min(1).optional(),
            quantity: z.number().int().min(0).optional(),
            delta: z.number().int().optional(),
            changeFromQuantity: z.number().int().nullable().optional(),
            reason: z.string().trim().min(1).optional(),
          })
          .refine((item) => item.quantity !== undefined || item.delta !== undefined, {
            message: 'Each inventory update must specify either quantity or delta',
          })
      )
      .optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export function createProductsRouter(productService) {
  const router = Router();

  router.get('/', validate(listQuerySchema, 'query'), async (req, res, next) => {
    try {
      const result = await productService.listProducts(req.query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', validate(createProductSchema, 'body'), async (req, res, next) => {
    try {
      const result = await productService.createProduct(req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', validate(updateProductSchema, 'body'), async (req, res, next) => {
    try {
      const result = await productService.updateProduct(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
