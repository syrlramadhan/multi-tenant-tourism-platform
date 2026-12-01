// Server only: the database functions behind each content module in lib/content-modules.ts.
import { db } from "@/lib/db";
import type { ContentModuleKey } from "@/lib/content-modules";

/** The fields every content item has; the rest are read through the module's field list. */
export interface ContentRecord {
  id: string;
  tenantId: string;
  createdById: string;
  updatedById: string;
}

type NewItem<T> = Omit<T, "id" | "createdAt" | "updatedAt" | "createdById" | "updatedById">;

interface ContentStore {
  getById(id: string): Promise<ContentRecord | null>;
  /** `data` has been validated by parseContentInput, plus tenantId, status and (where needed) slug. */
  create(data: Record<string, unknown>, userId: string): Promise<ContentRecord>;
  update(id: string, data: Record<string, unknown>, userId: string): Promise<ContentRecord | null>;
  remove(id: string): Promise<boolean>;
}

type Item<F extends (...args: never[]) => Promise<unknown>> = NonNullable<Awaited<ReturnType<F>>>;

export const CONTENT_STORES: Record<ContentModuleKey, ContentStore> = {
  accommodations: {
    getById: (id) => db.getAccommodationById(id),
    create: (data, userId) =>
      db.createAccommodation(data as NewItem<Item<typeof db.getAccommodationById>>, userId),
    update: (id, data, userId) => db.updateAccommodation(id, data, userId),
    remove: (id) => db.deleteAccommodation(id),
  },
  culinary: {
    getById: (id) => db.getCulinaryById(id),
    create: (data, userId) => db.createCulinary(data as NewItem<Item<typeof db.getCulinaryById>>, userId),
    update: (id, data, userId) => db.updateCulinary(id, data, userId),
    remove: (id) => db.deleteCulinary(id),
  },
  vehicles: {
    getById: (id) => db.getVehicleById(id),
    create: (data, userId) => db.createVehicle(data as NewItem<Item<typeof db.getVehicleById>>, userId),
    update: (id, data, userId) => db.updateVehicle(id, data, userId),
    remove: (id) => db.deleteVehicle(id),
  },
  fashion: {
    getById: (id) => db.getFashionById(id),
    create: (data, userId) => db.createFashion(data as NewItem<Item<typeof db.getFashionById>>, userId),
    update: (id, data, userId) => db.updateFashion(id, data, userId),
    remove: (id) => db.deleteFashion(id),
  },
  "tour-guides": {
    getById: (id) => db.getTourGuideById(id),
    create: (data, userId) => db.createTourGuide(data as NewItem<Item<typeof db.getTourGuideById>>, userId),
    update: (id, data, userId) => db.updateTourGuide(id, data, userId),
    remove: (id) => db.deleteTourGuide(id),
  },
  groceries: {
    getById: (id) => db.getGroceryById(id),
    create: (data, userId) => db.createGrocery(data as NewItem<Item<typeof db.getGroceryById>>, userId),
    update: (id, data, userId) => db.updateGrocery(id, data, userId),
    remove: (id) => db.deleteGrocery(id),
  },
  documentations: {
    getById: (id) => db.getDocumentationById(id),
    create: (data, userId) =>
      db.createDocumentation(data as NewItem<Item<typeof db.getDocumentationById>>, userId),
    update: (id, data, userId) => db.updateDocumentation(id, data, userId),
    remove: (id) => db.deleteDocumentation(id),
  },
};
