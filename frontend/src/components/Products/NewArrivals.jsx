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
    <section className='py-9 sm:py-12 lg:py-16 px-3 sm:px-5 lg:px-8'>
        <div className='container mx-auto flex items-end justify-between gap-3 mb-5 sm:mb-8'>
            <div className="min-w-0"><h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-background-dark mb-2">Explore New Arrivals</h2>
            <p className='text-sm sm:text-base text-stone-600'>Discover our latest collection of handcrafted crochet items.</p></div>

            {/* Scroll Button */}
            <div className="flex shrink-0 justify-end gap-2">
                <button 
                type="button"
                aria-label="Scroll new arrivals left"
                onClick={() => scroll('left')}
                disabled={!canScrollLeft}
                className={`bg-white border border-stone-200 rounded-full size-10 sm:size-11 grid place-items-center hover:bg-stone-100 transition ${!canScrollLeft ? 'opacity-50 cursor-not-allowed' : ''}`}>
                    <FiChevronLeft className='text-2xl' aria-hidden="true"/>
                </button>
                <button 
                type="button"
                aria-label="Scroll new arrivals right"
                disabled={!canScrollRight}
                onClick={() => scroll('right')}
                className={`bg-white border border-stone-200 rounded-full size-10 sm:size-11 grid place-items-center hover:bg-stone-100 transition ${!canScrollRight ? 'opacity-50 cursor-not-allowed' : ''}`}>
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
        className={`container mx-auto overflow-x-auto flex gap-2.5 sm:gap-4 lg:gap-5 relative pb-2 ${isDragging ? 'cursor-grabbing' : 'cursor-grab' }`}>
            {loading ? ( <p className="text-center w-full py-10">Loading Products...</p> ) : products.map((product) => (
                <div key={product._id} 
                className="basis-[calc((100%_-_0.625rem)/2)] sm:basis-[calc((100%_-_2rem)/3)] lg:basis-[calc((100%_-_3.75rem)/4)] shrink-0 min-w-0 relative flex ">
                    <div className="bg-white rounded-lg border border-stone-200/80 overflow-hidden w-full group">
                        <div className="aspect-square overflow-hidden bg-stone-100">
                          <img 
                            src={getImageUrl(product.image || product.images?.[0]?.url)} 
                            alt={product.name} 
                            draggable="false" loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        </div>

                        <div className="p-2.5 sm:p-4">
                            <Link to={`/product/${product._id}`} className='block'>
                            <h3 className="text-sm sm:text-base font-semibold leading-snug line-clamp-2 min-h-[2.7em] text-background-dark">{product.name}</h3>
                            <p className="mt-1 text-sm sm:text-base font-semibold text-primary">₹{product.price}</p>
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
