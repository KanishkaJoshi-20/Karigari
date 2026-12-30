import { Search, X } from 'lucide-react';
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const SearchBar = () => {
    const navigate = useNavigate();
    const[searchTerm, setSearchTerm] = useState('');
    const[isOpen, setIsOpen] = useState(false);

    const handleSearchToggle = () => {
        setIsOpen(!isOpen);
    }

    const handleSearch = (e) =>{
        e.preventDefault();
        navigate('/collections/all?keyword=' + encodeURIComponent(searchTerm.trim()));
        setIsOpen(false);
    }
  return (
    <div className={`flex items-center justify-center ${isOpen ? 'fixed inset-x-0 top-0 z-50 bg-white p-4 shadow-lg' : 'w-auto'}`}>
        {isOpen ? (
            <form 
             role='search'
             className='flex items-center gap-2 w-full max-w-xl mx-auto' 
             onSubmit={handleSearch}>
              <button
                type='button'
                aria-label='Close search'
                onClick={handleSearchToggle}
                className='size-11 shrink-0 grid place-items-center rounded-full text-gray-600 hover:bg-stone-100 hover:text-gray-800'>
                  <X className='h-6 w-6' aria-hidden='true'/>
              </button>
              <div className='flex min-w-0 flex-1 items-center rounded-full bg-gray-100 shadow-sm focus-within:ring-2 focus-within:ring-primary/40'>
              <input 
                type='text' 
                name='search' 
                aria-label='Search products'
                placeholder='Search' 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)}
                className='min-w-0 flex-1 bg-transparent pl-4 pr-2 py-3 rounded-full focus:outline-none placeholder:text-gray-700'/>
            
            <button type='submit' aria-label='Submit search' className='size-11 shrink-0 grid place-items-center mr-1 rounded-full text-gray-600 hover:bg-stone-200 hover:text-gray-800'>
                <Search className='h-6 w-6' aria-hidden='true'/>
            </button>
              </div>
        </form>) : (
            <button type='button' aria-label='Open search' onClick={handleSearchToggle}>
                <Search className='h-6 w-6'/>
            </button>
        )}
    </div>
  )
}

export default SearchBar