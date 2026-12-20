"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type {
  CacheStrategy,
  CreateProductInput,
  Product,
  UpdateProductInput,
} from "@/lib/types";

interface ProductModalProps {
  mode: "create" | "edit";
  product: Product | null;
  activeStrategy: CacheStrategy;
  saving: boolean;
  onClose: () => void;
  onCreate: (input: CreateProductInput) => Promise<void>;
  onUpdate: (id: number, input: UpdateProductInput) => Promise<void>;
}

const WRITE_HINTS: Record<CacheStrategy, string> = {
  CACHE_ASIDE: "Writes to PostgreSQL then deletes the cached key (invalidates).",
  READ_THROUGH: "Writes to PostgreSQL then invalidates the cached key.",
  WRITE_THROUGH: "Writes to PostgreSQL AND Redis synchronously (higher latency, warm reads).",
  WRITE_BEHIND: "Writes to Redis immediately and queues an async PostgreSQL flush.",
  WRITE_AROUND: "Writes directly to PostgreSQL and skips populating Redis.",
};

export function ProductModal({
  mode,
  product,
  activeStrategy,
  saving,
  onClose,
  onCreate,
  onUpdate,
}: ProductModalProps) {
  const [sku, setSku] = useState(
    mode === "create"
      ? `PROD-${Math.floor(1000 + Math.random() * 9000)}`
      : product?.sku ?? ""
  );
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "Electronics");
  const [description, setDescription] = useState(product?.description ?? "");
  const [price, setPrice] = useState(
    product?.price !== undefined ? String(product.price) : "49.99"
  );
  const [stock, setStock] = useState(
    product?.stock !== undefined ? String(product.stock) : "100"
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedPrice = Number(price);
    const parsedStock = Number(stock);

    if (!name.trim()) {
      setError("Product name is required.");
      return;
    }
    if (mode === "create" && !sku.trim()) {
      setError("SKU is required.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError("Price must be a non-negative number.");
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setError("Stock must be a non-negative integer.");
      return;
    }

    if (mode === "create") {
      await onCreate({
        sku: sku.trim(),
        name: name.trim(),
        category: category.trim() || "General",
        description: description.trim(),
        price: parsedPrice,
        stock: parsedStock,
      });
    } else if (product) {
      await onUpdate(product.id, {
        name: name.trim(),
        category: category.trim() || "General",
        description: description.trim(),
        price: parsedPrice,
        stock: parsedStock,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-slate-900 shadow-2xl shadow-black/60">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2
              id="product-modal-title"
              className="text-sm font-semibold text-slate-100"
            >
              {mode === "create"
                ? "Create New Product"
                : `Edit Product #${product?.id}`}
            </h2>
            <p className="mt-0.5 text-[11px] font-mono text-sky-400">
              {activeStrategy}: {WRITE_HINTS[activeStrategy]}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                SKU
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                disabled={mode === "edit"}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none disabled:opacity-50"
                placeholder="PROD-1001"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                placeholder="Electronics"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Product Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              placeholder="Mechanical Keyboard Pro"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none resize-none"
              placeholder="Short description stored in PostgreSQL and cached in Redis"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Price (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Stock Quantity
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {error ? (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg border border-sky-500/40 bg-sky-500/20 px-4 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/30 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : mode === "create"
                  ? "Create Product"
                  : `Save via ${activeStrategy}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
