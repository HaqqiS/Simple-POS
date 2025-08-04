import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";

//query untuk fetching data
// mutation untuk create, update, delete

export const categoryRouter = createTRPCRouter({
  getCategories: protectedProcedure.query(async ({ ctx }) => {
    const { db } = ctx;

    const categories = await db.category.findMany({
      select: {
        id: true,
        name: true,
        productCount: true,
        _count: {
          select: {
            Products: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    return categories;
  }),

  createCategory: protectedProcedure
    .input(
      z.object({
        name: z
          .string()
          .min(3, "Category name must be at least 3 characters long"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db } = ctx;
      const newCategory = await db.category.create({
        data: {
          name: input.name,
        },
        select: {
          id: true,
          name: true,
          productCount: true,
        },
      });

      return newCategory;
    }),

  deleteCategoryById: protectedProcedure
    .input(
      z.object({
        categoryId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db } = ctx;
      await db.category.delete({
        where: {
          id: input.categoryId,
        },
        select: {
          id: true,
          name: true,
          productCount: true,
        },
      });
    }),

  editCategoryById: protectedProcedure
    .input(
      z.object({
        categoryId: z.string(),
        name: z
          .string()
          .min(3, "Category name must be at least 3 characters long"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db } = ctx;
      await db.category.update({
        where: { id: input.categoryId },
        data: { name: input.name },
      });
    }),
});
