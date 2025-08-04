import { create } from "zustand";

type CartItem = {
  productId: string;
  name: string;
  price: number;
  imageUrl: string;
  quantity: number;
};

type AddToCartItem = Omit<CartItem, "quantity">;

interface CartState {
  items: CartItem[];
  addToCart: (newItem: AddToCartItem) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()((set) => ({
  items: [],
  addToCart: (newItem) => {
    set((currentState) => {
      const duplicateItems = [...currentState.items];

      const existingItemIndex = duplicateItems.findIndex(
        (item) => item.productId === newItem.productId,
      );

      if (existingItemIndex === -1) {
        duplicateItems.push({
          productId: newItem.productId,
          name: newItem.name,
          price: newItem.price,
          imageUrl: newItem.imageUrl,
          quantity: 1, // Default quantity to 1 when adding a new item
        });
      } else {
        const itemToUpdate = duplicateItems[existingItemIndex];
        if (!itemToUpdate)
          return {
            ...currentState,
          };

        itemToUpdate.quantity += 1; // Increment quantity if item already exists
      }

      return {
        ...currentState,
        items: duplicateItems,
      };
    });
  },
  clearCart: () => {
    set((currentState) => ({
      ...currentState,
      items: [],
    }));
  },
}));
