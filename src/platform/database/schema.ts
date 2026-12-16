/**
 * Punto de reunión de las tablas de todos los módulos para Drizzle y drizzle-kit.
 *
 * Cada módulo define sus tablas en `src/modules/<modulo>/infrastructure/schema.ts`
 * (dentro de su propio esquema lógico de PostgreSQL) y se reexporta aquí.
 * En F2 todavía no hay tablas de dominio: la migración inicial solo instala extensiones.
 */
export {};
