UPDATE "products" AS product
SET "purpose" = 'RAW_MATERIAL'
WHERE product."id" IN (
  SELECT ingredient."raw_material_id"
  FROM "recipe_ingredients" AS ingredient
);

UPDATE "products" AS product
SET "purpose" = 'FINISHED'
WHERE product."id" IN (
  SELECT ingredient."product_id"
  FROM "recipe_ingredients" AS ingredient
)
AND product."id" NOT IN (
  SELECT ingredient."raw_material_id"
  FROM "recipe_ingredients" AS ingredient
);
