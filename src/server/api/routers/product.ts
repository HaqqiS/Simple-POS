import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { supabaseAdmin } from "@/server/supabase-admin";
import { Bucket } from "@/server/bucket";
import { TRPCError } from "@trpc/server";
import type { Prisma } from "@prisma/client";

export const productRouter = createTRPCRouter({
  getProducts: protectedProcedure
    .input(
      z.object({
        categoryId: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { db } = ctx;

      const whereClause: Prisma.ProductWhereInput = {};

      if (input.categoryId !== "all") {
        whereClause.categoryId = input.categoryId;
      }

      const products = await db.product.findMany({
        where: whereClause,
        select: {
          id: true,
          name: true,
          price: true,
          imageUrl: true,
          category: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          name: "asc",
        },
      });

      return products;
    }),

  createProduct: protectedProcedure
    .input(
      z.object({
        name: z.string().min(2).max(50),
        price: z.coerce.number().min(1000),
        categoryId: z.string(),
        imageUrl: z.string().url(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db } = ctx;

      const newProduct = await db.product.create({
        data: {
          name: input.name,
          price: input.price,
          // categoryId: input.categoryId,
          category: {
            connect: {
              id: input.categoryId,
            },
          },
          imageUrl: input.imageUrl,
        },
        select: {
          id: true,
          name: true,
          price: true,
          imageUrl: true,
          category: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      return newProduct;
    }),

  createProductImageUploadSignedUrl: protectedProcedure.mutation(async () => {
    const { data, error } = await supabaseAdmin.storage
      .from(Bucket.ImageProduct)
      .createSignedUploadUrl(`${Date.now()}.jpeg`);

    if (error) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: error.message,
      });
    }

    return data;
  }),

  deleteProductById: protectedProcedure
    .input(
      z.object({
        productId: z.string(),
        // imageUrl sekarang tidak lagi optional di input tRPC,
        // karena kita akan mengambilnya dari DB untuk memastikan keaslian.
        // Namun, jika Anda ingin tetap mengirimnya dari frontend,
        // bisa tetap optional, tapi logic fetch dari DB lebih aman.
        // Untuk sekarang, kita akan mengambil imageUrl dari DB.
        // imageUrl: z.string().url().optional(), // Hapus atau biarkan jika Anda tetap ingin mengirim dari frontend
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { db } = ctx;

      console.log("Attempting to delete product with ID:", input.productId);

      // 1. Ambil data produk dari database terlebih dahulu
      // Ini penting untuk:
      // a. Memastikan produk tersebut ada.
      // b. Mendapatkan imageUrl yang pasti benar dari sumber data utama.
      const product = await db.product.findUnique({
        where: {
          id: input.productId,
        },
        select: {
          imageUrl: true, // Hanya ambil imageUrl yang kita butuhkan
        },
      });

      if (!product) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Product not found.",
        });
      }

      // Hapus gambar dari Supabase Storage jika imageUrl ada
      if (product.imageUrl) {
        // Ekstraksi path file. Ini sudah benar berdasarkan URL Anda.
        const path = product.imageUrl.split("/").pop();

        console.log("Image URL to delete:", product.imageUrl);
        console.log("Extracted file path for Supabase:", path);

        if (!path) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to extract image file name from URL.",
          });
        }

        // Panggil Supabase Storage untuk menghapus file
        // Pastikan nilai Bucket.ImageProduct adalah 'image-product'
        const { error: storageError } = await supabaseAdmin.storage
          .from(Bucket.ImageProduct)
          .remove([path]); // Perubahan utama tetap di sini.

        // Log error dari Supabase secara detail
        if (storageError) {
          console.error("Supabase Storage Delete Error:", storageError);
          // throw new TRPCError({ // Anda bisa memilih untuk melempar error di sini
          //   code: "INTERNAL_SERVER_ERROR",
          //   message: `Failed to delete image from storage: ${storageError.message}`,
          // });
          // Atau, lebih baik, log saja errornya dan lanjutkan penghapusan DB,
          // karena penghapusan gambar tidak boleh menghentikan penghapusan produk dari DB
          // jika tujuan utamanya adalah membersihkan data produk.
          // Anda bisa memutuskan seberapa kritis kegagalan penghapusan gambar.
        } else {
          console.log("Image successfully deleted from Supabase Storage.");
        }
      } else {
        console.log("No image URL found for product, skipping image deletion.");
      }

      // Hapus produk dari database
      // Ini harus dilakukan setelah mencoba menghapus gambar (atau jika tidak ada gambar)
      await db.product.delete({
        where: {
          id: input.productId,
        },
        select: {
          // Select yang Anda butuhkan setelah delete (misal untuk return ke frontend)
          id: true,
          name: true,
          imageUrl: true,
        },
      });

      console.log("Product successfully deleted from database.");

      // Opsional: Return konfirmasi sukses atau data yang dihapus
      return { success: true, productId: input.productId };
    }),
});
