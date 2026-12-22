import type { Layout } from "@/lib/layout";

export type AppRole = "admin" | "stock_manager" | "staff";
export type ProductStatus = "draft" | "active" | "archived";
export type ImageType = "front" | "back" | "side" | "fabric" | "detail" | "colour" | "other";

export interface Category { id: string; slug: string; name_en: string; name_km: string; sort_order: number; is_active: boolean }
export interface Size { id: string; label: string; sort_order: number }
export interface Colour { id: string; code: string; name_en: string; name_km: string; hex: string; sort_order: number }
export interface Branch { id: string; code: string; name_en: string; name_km: string; address: string; phone: string; telegram: string; is_active: boolean; sort_order: number }

export interface ColourChip { id: string; name_en: string; name_km: string; hex: string; /** this colour's own code within the style, if set */ code?: string | null }

/** Row returned by staff_search_products / public_search_products */
export interface SearchRow {
  id: string;
  code: string;
  name_en: string;
  name_km: string;
  category_id: string;
  price: number | null;
  status?: ProductStatus;
  is_new_arrival: boolean;
  created_at: string;
  thumb_path: string | null;
  image_path: string | null;
  colours: ColourChip[];
  sizes: { id: string; label: string; qty?: number; in_stock?: boolean }[];
  total_stock?: number;
  total_count: number;
}

export interface Product {
  id: string; code: string; name_en: string; name_km: string; category_id: string;
  description_en: string; description_km: string; price: number; status: ProductStatus;
  is_new_arrival: boolean; is_featured: boolean; is_best_seller: boolean;
  created_at: string; updated_at: string;
  features_en: string; features_km: string; fabric_en: string; fabric_km: string;
  fit_en: string; fit_km: string; care_en: string; care_km: string;
}

export interface ProductImage {
  id: string; product_id: string | null; colour_id: string | null; image_type: ImageType;
  storage_path: string; thumb_path: string; file_name: string; is_primary: boolean; sort_order: number; created_at: string;
  caption_en: string; caption_km: string;
}

export interface PublicSettings {
  brand_name: string;
  show_prices: boolean;
  currency_symbol: string;
  contact_phone: string;
  telegram_username: string;
  messenger_username: string;
  facebook_url: string;
  contact_email: string;
  contact_address_en: string;
  contact_address_km: string;
  store_hours: string;
  /** Ordering switches, changed by the admin under Settings */
  order_web: boolean;
  order_telegram: boolean;
  pay_cod: boolean;
  pay_bank: boolean;
  bank_details: string;
  /** KHQR picture in the product-images bucket */
  khqr_path: string;
  /** Order and visibility of page sections, changed under Layout */
  layout: Layout;
  /** Extra contact links shown with the contact buttons, e.g. a Telegram channel or a second Facebook page */
  extra_links?: { label_en: string; label_km: string; url: string }[];
}

export type OrderStatus = "new" | "confirmed" | "completed" | "cancelled";

export interface OrderItem { id: number; code: string; name: string; colour: string; size: string; quantity: number; unit_price: number }

export interface Order {
  id: string; number: string; customer_name: string; phone: string;
  method: "delivery" | "pickup"; payment: "cod" | "bank";
  address: string; note: string; status: OrderStatus; created_at: string;
  order_items: OrderItem[];
}
