"use client";

import { Bed, Scissors, ShoppingBag, Stethoscope, type LucideIcon } from "lucide-react";
import { createContext, useContext, useState } from "react";

import { slugify } from "@/lib/register/form-state";

// The four example businesses behind the preview. `code` is the register form's category, so a claim carries over.
export type ShopType = {
  code: "grooming" | "veterinary" | "pet_store" | "boarding_daycare";
  label: string;
  example: string;
  colour: string;
  photo: string;
  icon: LucideIcon;
  services: { name: string; price: string }[];
};

export const SHOP_TYPES: ShopType[] = [
  {
    code: "grooming",
    label: "Grooming",
    example: "Happy Paws",
    colour: "#0f766e",
    photo: "/photos/grooming.webp",
    icon: Scissors,
    services: [
      { name: "Full groom", price: "₹1,200" },
      { name: "Bath and dry", price: "₹600" },
      { name: "Nail trim", price: "₹200" },
    ],
  },
  {
    code: "veterinary",
    label: "Vet clinic",
    example: "Little Tails Vet",
    colour: "#be185d",
    photo: "/photos/vet.webp",
    icon: Stethoscope,
    services: [
      { name: "Check-up", price: "₹500" },
      { name: "Vaccination", price: "from ₹800" },
      { name: "Dental clean", price: "₹2,500" },
    ],
  },
  {
    code: "pet_store",
    label: "Pet store",
    example: "Purr & Wag",
    colour: "#c2410c",
    photo: "/photos/store.webp",
    icon: ShoppingBag,
    services: [
      { name: "Dog food, 3 kg", price: "₹950" },
      { name: "Cat litter, 5 kg", price: "₹450" },
      { name: "Chew toys", price: "from ₹150" },
    ],
  },
  {
    code: "boarding_daycare",
    label: "Boarding",
    example: "Cosy Kennel",
    colour: "#6d28d9",
    photo: "/photos/boarding.webp",
    icon: Bed,
    services: [
      { name: "Overnight stay", price: "₹900" },
      { name: "Day care", price: "₹500" },
      { name: "Pick-up and drop", price: "₹250" },
    ],
  },
];

type Shop = {
  name: string;
  setName: (name: string) => void;
  // Shown on the sign until the visitor types: the page demonstrates itself once, then waits.
  example: string;
  setExample: (example: string) => void;
  type: ShopType;
  setType: (type: ShopType) => void;
  // Set once the visitor chooses a trade themselves; only then is it carried into registration.
  picked: boolean;
  pick: (type: ShopType) => void;
};

// The shop name in every example: the visitor's own once they type one, a neutral one until then.
export function shopName(name: string): string {
  return name.trim() || "Your brand";
}

// The page address in every example: the visitor's own once they type a name, a neutral one until then.
export function pageSlug(name: string): string {
  return slugify(name.trim()) || "your-brand";
}

const ShopContext = createContext<Shop | null>(null);

// One shop for the whole page: what's typed at the top shows in every preview below it.
export function ShopProvider({ children }: { children: React.ReactNode }) {
  const [name, setName] = useState("");
  const [example, setExample] = useState("");
  const [type, setType] = useState(SHOP_TYPES[0]);
  const [picked, setPicked] = useState(false);
  const pick = (next: ShopType) => {
    setPicked(true);
    setType(next);
  };
  return <ShopContext.Provider value={{ name, setName, example, setExample, type, setType, picked, pick }}>{children}</ShopContext.Provider>;
}

export function useShop(): Shop {
  const shop = useContext(ShopContext);
  if (!shop) throw new Error("useShop needs ShopProvider");
  return shop;
}
