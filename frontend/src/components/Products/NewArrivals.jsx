import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { getImageUrl } from '../../utils/getImageUrl';

const SCROLL_TOLERANCE_PX = 4;

function NewArrivals({ products = [], loading = false }) {
    const scrollRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);
    const [startX, setStartX] = useState(0);
    const [scrollLeft, setScrollLeft] = useState(0);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(true);

    const handleScroll = useCallback(() => {
        const scrollContainer = scrollRef.current;
        if (!scrollContainer) return;
        const leftScroll = scrollContainer.scrollLeft;
        const maxScrollLeft = scrollContainer.scrollWidth - scrollContainer.clientWidth;
        setCanScrollLeft(leftScroll > SCROLL_TOLERANCE_PX);
        setCanScrollRight(maxScrollLeft - leftScroll > SCROLL_TOLERANCE_PX);
    }, []);

    // Mouse Down Event
    const handleMouseDown = (e) => {
        setIsDragging(true);
        setStartX(e.pageX - scrollRef.current.offsetLeft);
        setScrollLeft(scrollRef.current.scrollLeft);
    };

    const handleMouseMove = (e) => {
        if (!isDragging) return;
        e.preventDefault();
        const x = e.pageX - scrollRef.current.offsetLeft;
        const walk = x - startX;
        scrollRef.current.scrollLeft = scrollLeft - walk;
    };

    const handleMouseLeave = () => {
        setIsDragging(false);
    };

    // function to call when scroll buttons are clicked
    const scroll = (direction) => {
        const scrollContainer = scrollRef.current;
        if (!scrollContainer) return;
        const step = Math.max(300, Math.round(scrollContainer.clientWidth * 0.75));
        const delta = direction === 'left' ? -step : step;
        const maxScrollLeft = Math.max(0, scrollContainer.scrollWidth - scrollContainer.clientWidth);
        const targetLeft = Math.min(maxScrollLeft, Math.max(0, scrollContainer.scrollLeft + delta));
        if (typeof scrollContainer.scrollTo === 'function') {
            scrollContainer.scrollTo({ left: targetLeft, behavior: 'smooth' });
        } else {
            scrollContainer.scrollLeft = targetLeft;
        }
        setTimeout(handleScroll, 380);
    };

    useEffect(() => {
        const scrollContainer = scrollRef.current;
        if (!scrollContainer) return;
        scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
        scrollContainer.addEventListener('scrollend', handleScroll, { passive: true });
        window.addEventListener('resize', handleScroll);
        let observer;
        if (typeof ResizeObserver === 'function') {
            observer = new ResizeObserver(handleScroll);
            observer.observe(scrollContainer);
        }
        const frame = requestAnimationFrame(handleScroll);
        return () => {
            cancelAnimationFrame(frame);
            scrollContainer.removeEventListener('scroll', handleScroll);
            scrollContainer.removeEventListener('scrollend', handleScroll);
            window.removeEventListener('resize', handleScroll);
            observer?.disconnect();
        };
    }, [products.length, loading, handleScroll]);

  return (
    <section className='py-16 px-4 lg:px-0'>
        <div className='container mx-auto text-center mb-10 relative'>
            <h2 className="text-3xl font-bold mb-4 mt-4">Explore New Arrivals</h2>
            <p className='text-lg text-gray-600 mb-4 md:mb-8'>Discover our latest collection of handcrafted crochet items.</p>

            {/* Scroll Button */}
            <div className="flex justify-center space-x-2 md:absolute md:right-0 md:top-1/2 md:-translate-y-1/2">
                <button 
                type="button"
                aria-label="Scroll new arrivals left"
                onClick={() => scroll('left')}
                disabled={!canScrollLeft}
                className={`bg-white border border-gray-300 rounded-full p-2 shadow-md hover:bg-gray-100 transition ${!canScrollLeft ? 'opacity-50 cursor-not-allowed' : ''}`}>
                    <FiChevronLeft className='text-2xl' aria-hidden="true"/>
                </button>
                <button 
                type="button"
                aria-label="Scroll new arrivals right"
                disabled={!canScrollRight}
                onClick={() => scroll('right')}
                className={`bg-white border border-gray-300 rounded-full p-2 shadow-md hover:bg-gray-100 transition ${!canScrollRight ? 'opacity-50 cursor-not-allowed' : ''}`}>
                    <FiChevronRight className='text-2xl' aria-hidden="true"/>
                </button>
            </div>
        </div>

        {/* Scrollable content */}
        <div 
        ref={scrollRef} 
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseLeave}
        onMouseLeave={handleMouseLeave}
        className={`container mx-auto overflow-x-scroll flex space-x-6 relative ${isDragging ? 'cursor-grabbing' : 'cursor-grab' }`}>
            {loading ? ( <p className="text-center w-full py-10">Loading Products...</p> ) : products.map((product) => (
                <div key={product._id} 
                className="min-w-[90%] sm:min-w-[48%] lg:min-w-[30%] relative ">
                    <div className="bg-white rounded-lg shadow-md overflow-hidden">
                        <div className="aspect-[4/5] overflow-hidden">
                          <img 
                            src={getImageUrl(product.image || product.images?.[0]?.url)} 
                            alt={product.name} 
                            draggable="false"
                            className="w-full h-full object-cover rounded-lg hover:scale-105 transition-transform duration-300" />
                        </div>

                        <div className="absolute bottom-0 left-0 right-0 bg-opacity-75 backdrop-blur-md text-white p-4 rounded-b-lg">
                            <Link to={`/product/${product._id}`} className='block'>
                            <h3 className="text-lg font-semibold">{product.name}</h3>
                            <p className="mt-1"> ₹ {product.price}</p>
                            </Link>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    </section>
  )
}

export default NewArrivals;
