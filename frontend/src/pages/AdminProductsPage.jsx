import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchAdminProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
} from "../redux/slices/adminSlice";
import { toast } from "sonner";
import { FaPlus, FaEdit, FaTrash, FaTimes } from "react-icons/fa";
import { getImageUrl } from "../utils/getImageUrl";

const EMPTY_FORM = {
  name: "",
  price: "",
  description: "",
  category: "Hair Clip",
  brand: "Karigari",
  countInStock: "",
  image: "",
};

const AdminProductsPage = () => {
  const dispatch = useDispatch();
  const { products, loading } = useSelector((state) => state.admin);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    dispatch(fetchAdminProducts());
  }, [dispatch]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (product) => {
    setEditingId(product._id);
    setForm({
      name: product.name,
      price: product.price,
      description: product.description,
      category: product.category,
      brand: product.brand,
      countInStock: product.countInStock,
      previousStock: product.countInStock,
      image: product.image,
    });
    setShowForm(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || uploading) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      e.target.value = "";
      toast.error("Choose a JPEG, PNG, GIF or WebP image up to 5 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    setUploading(true);
    try {
      const imageUrl = await dispatch(uploadProductImage(formData)).unwrap();
      setForm((prev) => ({ ...prev, image: imageUrl }));
      toast.success("Image uploaded");
    } catch (err) {
      toast.error(typeof err === "string" ? err : "Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (uploading) return;
    const productData = { ...form, price: Number(form.price), countInStock: Number(form.countInStock) };

    try {
      if (editingId) {
        if (productData.countInStock === form.previousStock) delete productData.countInStock;
        await dispatch(updateProduct({ id: editingId, productData })).unwrap();
        toast.success("Product updated");
      } else {
        await dispatch(createProduct(productData)).unwrap();
        toast.success("Product created");
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      toast.error(err || "Something went wrong");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this product from the catalog?")) return;
    try {
      await dispatch(deleteProduct(id)).unwrap();
      toast.success("Product deleted");
    } catch (err) {
      console.error("Delete error:", err);
      toast.error(typeof err === "string" ? err : "Delete failed: " + JSON.stringify(err));
    }
  };

  return (
    <div className="min-w-0 max-w-7xl mx-auto">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div><h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-background-dark">Products</h1><p className="mt-1 text-sm text-stone-600">{products.length} {products.length === 1 ? 'product' : 'products'} in catalog</p></div>
        <button type="button" onClick={openAdd} className="flex items-center gap-2 bg-background-dark text-white px-4 py-2.5 rounded-default text-sm font-medium hover:bg-primary transition-colors">
          <FaPlus aria-hidden="true" /> Add Product
        </button>
      </div>

      {/* ─── FORM MODAL ─── */}
      {showForm && (
        <div className="fixed inset-0 bg-background-dark/50 z-50 flex items-center justify-center p-3 sm:p-5">
          <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-xl w-full max-w-lg p-4 sm:p-6 relative max-h-[90dvh] overflow-y-auto">
            <button type="button" disabled={uploading} aria-label="Close product form" onClick={() => setShowForm(false)} className="absolute top-4 right-4 text-gray-500 hover:text-black">
              <FaTimes size={18} />
            </button>
            <h2 className="text-xl font-semibold mb-4">{editingId ? "Edit Product" : "Add Product"}</h2>

            <label htmlFor="product-name" className="block mb-1 text-sm font-medium">Name</label>
            <input id="product-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full min-w-0 border border-stone-300 bg-white px-3 py-2.5 rounded-default text-sm focus:border-primary mb-3" />

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label htmlFor="product-price" className="block mb-1 text-sm font-medium">Price (₹)</label>
                <input id="product-price" required type="number" min="0.01" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full min-w-0 border border-stone-300 bg-white px-3 py-2.5 rounded-default text-sm focus:border-primary" />
              </div>
              <div>
                <label htmlFor="product-stock" className="block mb-1 text-sm font-medium">Stock</label>
                <input id="product-stock" required type="number" min="0" step="1" value={form.countInStock} onChange={(e) => setForm({ ...form, countInStock: e.target.value })} className="w-full min-w-0 border border-stone-300 bg-white px-3 py-2.5 rounded-default text-sm focus:border-primary" />
              </div>
            </div>

            <label htmlFor="product-category" className="block mb-1 text-sm font-medium">Category</label>
            <select id="product-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full min-w-0 border border-stone-300 bg-white px-3 py-2.5 rounded-default text-sm focus:border-primary mb-3">
              <option>Hair Clip</option>
              <option>Claw Clips</option>
              <option>Keychains</option>
              <option>Bookmarker</option>
              <option>Bag Charm</option>
              <option>Earpod Case</option>
              <option>Hair Accessories</option>
              <option>Purse</option>
              <option>Top</option>
              <option>Poshak</option>
              <option>Earrings</option>
              <option>Flower Pot</option>
              <option>Specs Holder</option>
              <option>Rubber Bands</option>
            </select>

            <label htmlFor="product-description" className="block mb-1 text-sm font-medium">Description</label>
            <textarea id="product-description" required rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full min-w-0 border border-stone-300 bg-white px-3 py-2.5 rounded-default text-sm focus:border-primary mb-3" />

            <label htmlFor="product-product" className="block mb-1 text-sm font-medium">Product Image</label>
            <input id="product-product" type="file" disabled={uploading} accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleImageUpload} className="mb-2 block w-full text-sm file:mr-3 file:border-0 file:rounded-default file:bg-stone-100 file:px-3 file:py-2 file:font-medium" />
            <p className="text-sm text-gray-600">JPEG, PNG, WebP or GIF up to 5 MB. Changing the photo keeps the original file.</p>
            {form.image && !uploading && <button type="button" className="my-2 text-sm underline" onClick={() => setForm(prev => ({ ...prev, image: "" }))}>Remove photo from listing</button>}
            {uploading && <p className="text-sm text-gray-500 mb-2">Uploading...</p>}
            {form.image && <img src={getImageUrl(form.image)} alt="preview" className="h-24 rounded mb-3 object-cover" />}

            <button type="submit" disabled={uploading} className="w-full bg-background-dark text-white py-3 rounded-default font-medium hover:bg-primary transition disabled:opacity-50">
              {editingId ? "Update Product" : "Create Product"}
            </button>
          </form>
        </div>
      )}

      {/* ─── TABLE ─── */}
      {loading ? (
        <p role="status" className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">Loading products…</p>
      ) : (
        <>
        <div className="grid gap-3 lg:hidden">
          {products.map((p) => (
            <article key={p._id} className="min-w-0 rounded-lg border border-stone-200 bg-white p-3">
              <div className="flex gap-3 items-start">
                <img src={getImageUrl(p.image)} alt={p.name} className="size-20 shrink-0 object-cover rounded-default bg-stone-100" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-background-dark break-words">{p.name}</h2>
                  <p className="text-xs text-stone-600 mt-1 break-words">{p.category}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-sm">
                    <span className="font-semibold text-primary">₹{p.price}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${p.countInStock > 0 ? "bg-stone-100 text-stone-700" : "bg-red-50 text-red-700"}`}>
                      {p.countInStock > 0 ? `${p.countInStock} in stock` : "Out of stock"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex gap-2 mt-3 pt-3 border-t border-stone-100">
                <button type="button" aria-label={`Edit ${p.name}`} onClick={() => openEdit(p)} className="flex-1 flex items-center justify-center gap-2 min-h-10 rounded-default border border-stone-200 text-sm font-medium hover:bg-stone-50"><FaEdit aria-hidden="true" /> Edit</button>
                <button type="button" aria-label={`Delete ${p.name}`} onClick={() => handleDelete(p._id)} className="flex items-center justify-center gap-2 min-h-10 px-3 rounded-default border border-red-100 text-red-700 text-sm hover:bg-red-50"><FaTrash aria-hidden="true" /> Delete</button>
              </div>
            </article>
          ))}
          {products.length === 0 && <p className="rounded-lg border border-stone-200 bg-white p-6 text-center text-sm text-stone-600">No products yet. Click "Add Product" to get started.</p>}
        </div>
        <div className="hidden lg:block bg-white rounded-lg border border-stone-200 overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-stone-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-stone-600">Image</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-stone-600">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-stone-600">Price</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-stone-600">Stock</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-stone-600">Category</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-stone-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {products.map((p) => (
                <tr key={p._id} className="hover:bg-stone-50/60 transition-colors">
                  <td className="px-4 py-3">
                    <img src={getImageUrl(p.image)} alt={p.name} className="h-14 w-14 object-cover rounded-default bg-stone-100" />
                  </td>
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3">₹{p.price}</td>
                  <td className="px-4 py-3">{p.countInStock}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{p.category}</td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <button type="button" aria-label={`Edit ${p.name}`} onClick={() => openEdit(p)} className="inline-flex items-center justify-center size-9 rounded-default border border-stone-200 text-stone-700 hover:bg-stone-100"><FaEdit aria-hidden="true" /></button>
                    <button type="button" aria-label={`Delete ${p.name}`} onClick={() => handleDelete(p._id)} className="inline-flex items-center justify-center size-9 rounded-default border border-red-100 text-red-700 hover:bg-red-50"><FaTrash aria-hidden="true" /></button>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr><td colSpan="6" className="px-4 py-6 text-center text-gray-400">No products yet. Click "Add Product" to get started.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
};

export default AdminProductsPage;
