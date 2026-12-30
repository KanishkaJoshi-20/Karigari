import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchProducts } from "../redux/slices/productSlice";
import { motion as Motion } from "framer-motion";
import { addToCart } from "../redux/slices/cartSlice";
import { toggleWishlist } from "../redux/slices/wishlistSlice";
import { toast } from "sonner";
import { FaFilter, FaTimes } from "react-icons/fa";
import { Heart } from "lucide-react";
import { Link, useParams, useSearchParams, useLocation } from "react-router-dom";
import { getImageUrl } from "../utils/getImageUrl";
import Pagination from "../components/Common/Pagination";

const COLLECTIONS = [
  "All",
  "Hair Clip",
  "Claw Clips",
  "Keychains",
  "Bookmarker",
  "Bag Charm",
  "Earpod Case",
  "Hair Accessories",
  "Purse",
  "Top",
  "Poshak",
  "Earrings",
  "Flower Pot",
  "Specs Holder",
  "Rubber Bands",
  "Wishlist"
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "rating_desc", label: "Top Rated" },
];

const CollectionPage = () => {
  const dispatch = useDispatch();
  const { products, loading, error, totalPages = 1 } = useSelector((state) => state.products);
  const { wishlistItems } = useSelector((state) => state.wishlist);

  const { collection } = useParams();
  const [selectedCategory, setSelectedCategory] = useState(() => COLLECTIONS.find(c => c.toLowerCase() === collection?.toLowerCase()) || "All");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [priceRange, setPriceRange] = useState([0, 5000]);
  const [sortBy, setSortBy] = useState("newest");
  const [currentPageLocal, setCurrentPageLocal] = useState(1);
  const sidebarRef = useRef(null);

  const [searchParams] = useSearchParams();
  const keyword = searchParams.get("keyword") || "";

  useEffect(() => {
    dispatch(fetchProducts({
      page: currentPageLocal,
      limit: 12,
      sort: sortBy, keyword, maxPrice: priceRange[1],
      category: selectedCategory === "All" || selectedCategory === "Wishlist" ? "" : selectedCategory
    }));
  }, [dispatch, selectedCategory, sortBy, currentPageLocal, keyword, priceRange]);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handleAddToCart = async (product) => {
    if (!product.countInStock) return toast.error("This product is out of stock");
    try {
      await dispatch(addToCart({
        product: product._id,
        name: product.name,
        image: getImageUrl(product.image || product.images?.[0]?.url),
        price: product.price,
        qty: 1,
        countInStock: product.countInStock ?? 0
      })).unwrap();
      toast.success('Product Added To Cart', { duration: 1000 });
    } catch (err) {
      toast.error(typeof err === "string" ? err : "Could not add product to cart");
    }
  };

  const handlePriceChange = (e) => {
    const value = parseInt(e.target.value);
    setPriceRange([priceRange[0], value]);
    setCurrentPageLocal(1);
  };

  const handleSortChange = (e) => {
    setSortBy(e.target.value);
    setCurrentPageLocal(1);
  };

  const handlePageChange = (page) => {
    setCurrentPageLocal(page);
    window.scrollTo(0, 0);
  };

  /* Filter & Sort Products */
  let filteredProducts = [];

  if (selectedCategory === "Wishlist") {
    filteredProducts = wishlistItems;
  } else {
    filteredProducts = products
      .filter((product) => {
        if (selectedCategory !== "All" && product.category !== selectedCategory) {
          return false;
        }
        if (product.price < priceRange[0] || product.price > priceRange[1]) {
          return false;
        }
        return true;
      });
  }

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-background-light">
      {/* Mobile Filter Button */}
      <button
        onClick={toggleSidebar}
        className="lg:hidden flex items-center gap-2 px-4 py-3 text-sm font-medium border-b border-stone-200 bg-background-light sticky top-0 z-40"
      >
        <FaFilter />
        Filters
      </button>

      {/* Sidebar Filters */}
      <aside
        ref={sidebarRef}
        className={`${isSidebarOpen ? "translate-x-0" : "-translate-x-full"
          } fixed inset-y-0 left-0 z-50 w-64 bg-white p-6 transition-transform duration-300 overflow-y-auto
        lg:static lg:translate-x-0 lg:w-64 lg:shrink-0 lg:border-r lg:border-stone-200`}
      >
        {/* Close button for mobile */}
        <button
          type="button"
          aria-label="Close filters"
          onClick={toggleSidebar}
          className="lg:hidden absolute top-4 right-4 p-2 hover:bg-gray-100 rounded"
        >
          <FaTimes />
        </button>

        {/* Categories Section */}
        <div className="mb-8">
          <h3 className="text-lg font-bold mb-4">Collections</h3>
          <ul className="space-y-2">
            {COLLECTIONS.map((category) => (
              <li key={category}>
                <button
                  onClick={() => {
                    setSelectedCategory(category);
                    setCurrentPageLocal(1);
                    setIsSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded transition-colors ${selectedCategory === category
                    ? "bg-primary text-white font-semibold"
                    : "text-gray-700 hover:bg-gray-100"
                    }`}
                >
                  {category}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Price Range Filter */}
        {selectedCategory !== "Wishlist" && (
          <div className="mb-8">
            <h3 className="text-lg font-bold mb-4">Price Range</h3>
            <div className="space-y-3">
              <input
                type="range"
                min="0"
                max="5000"
                step="100"
                value={priceRange[1]}
                onChange={handlePriceChange}
                className="w-full cursor-pointer accent-primary"
              />
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">₹{priceRange[0]}</span>
                <span className="text-sm font-semibold text-primary">₹{priceRange[1]}</span>
              </div>
              <p className="text-xs text-gray-500">
                Showing products between ₹{priceRange[0]} - ₹{priceRange[1]}
              </p>
            </div>
          </div>
        )}

        {/* Reset Filters */}
        <button
          onClick={() => {
            setSelectedCategory("All");
            setPriceRange([0, 5000]);
            setSortBy("newest");
            setCurrentPageLocal(1);
          }}
          className="w-full py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition-colors font-medium"
        >
          Reset Filters
        </button>
      </aside>

      {/* Main Content */}
      <section className="flex-1 min-w-0 px-3 py-5 sm:px-5 lg:px-8 lg:py-8">
        {/* Header with Title and Sort */}
        <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-2 mb-3">
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-semibold tracking-tight text-background-dark">
            {selectedCategory}
          </h1>

          {selectedCategory !== "Wishlist" && (
            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={handleSortChange}
              className="min-w-0 max-w-full px-2.5 sm:px-4 py-2 text-xs sm:text-sm border border-stone-200 rounded-default focus:outline-none focus:ring-2 focus:ring-primary bg-white"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Product Count */}
        <p className="text-xs sm:text-sm text-stone-600 mb-4 sm:mb-6">
          {selectedCategory === "Wishlist"
            ? `${filteredProducts.length} item${filteredProducts.length !== 1 ? 's' : ''} in wishlist`
            : `Showing ${filteredProducts.length} product${filteredProducts.length !== 1 ? 's' : ''}`
          }
        </p>

        {/* Loading & Error States */}
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-primary mx-auto mb-4"></div>
              <p className="text-gray-500">Loading products...</p>
            </div>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg mb-4">No products found matching your filters.</p>
            <button
              onClick={() => {
                setSelectedCategory("All");
                setPriceRange([0, 5000]);
                setSortBy("newest");
              }}
              className="text-primary font-semibold hover:underline"
            >
              Clear filters and view all products
            </button>
          </div>
        ) : (
          <>
            {/* Products Grid */}
            <Motion.div
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
              }}
              className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-5 mb-8"
            >
              {filteredProducts.map((product) => (
                <Motion.div
                  key={product._id}
                  variants={{
                    hidden: { opacity: 0, y: 20 },
                    visible: { opacity: 1, y: 0 }
                  }}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.2 }}
                  className="min-w-0 bg-white rounded-lg border border-stone-200/80 hover:border-primary/30 transition-colors flex flex-col relative overflow-hidden group"
                >
                  <Link to={`/product/${product._id}`} className="block relative aspect-square w-full cursor-pointer overflow-hidden bg-stone-100">
                    <img
                      src={getImageUrl(product.image || product.images?.[0]?.url)}
                      alt={product.name}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>
                  <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        dispatch(toggleWishlist(product)).unwrap().catch((msg) => toast.error(msg));
                      }}
                      className="absolute top-2 right-2 sm:top-3 sm:right-3 size-10 sm:size-11 grid place-items-center bg-white/95 rounded-full shadow-sm hover:scale-105 transition-transform z-10"
                      aria-label={wishlistItems?.some(item => item._id === product._id) ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
                    >
                      <Heart aria-hidden="true" size={18} className={wishlistItems?.some(item => item._id === product._id) ? 'fill-primary text-primary' : 'text-stone-500'} />
                    </button>

                  <div className="p-2.5 sm:p-3.5 flex flex-col flex-1 min-w-0">
                    <Link to={`/product/${product._id}`} className="block hover:text-primary transition-colors">
                      <h3 className="font-semibold text-sm sm:text-base leading-snug min-h-[2.7em] line-clamp-2 text-background-dark">
                        {product.name}
                      </h3>
                    </Link>

                    <p className="text-xs sm:text-sm text-stone-600 truncate mb-2">
                      {product.category}
                    </p>

                    {/* Rating */}
                    {product.rating > 0 && (
                      <div className="flex items-center gap-1 mb-2">
                        <span className="text-yellow-400">★</span>
                        <span className="text-sm font-medium">{product.rating}</span>
                        <span className="text-xs text-gray-500">({product.numReviews})</span>
                      </div>
                    )}

                    <div className="flex flex-col items-stretch sm:flex-row sm:flex-wrap sm:justify-between sm:items-center gap-1.5 sm:gap-2 mt-auto pt-2 border-t border-stone-100">
                      <span className="font-semibold text-sm sm:text-base text-primary">
                        ₹{product.price}
                      </span>

                      <button
                        type="button"
                        disabled={!product.countInStock}
                        onClick={(e) => {
                          e.preventDefault();
                          handleAddToCart(product);
                        }}
                        className="bg-background-dark text-white min-h-11 px-2.5 sm:px-3.5 py-1.5 rounded-default text-xs sm:text-sm font-medium hover:bg-primary focus:ring-2 focus:ring-primary/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {product.countInStock > 0 ? "Add" : "Out of stock"}
                      </button>
                    </div>
                  </div>
                </Motion.div>
              ))}
            </Motion.div>

            {/* Pagination */}
            {!selectedCategory.includes("Wishlist") && filteredProducts.length > 0 && (
              <Pagination
                currentPage={currentPageLocal}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                loading={loading}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default function CollectionRoute() {
  const location = useLocation();
  return <CollectionPage key={location.key} />;
};
