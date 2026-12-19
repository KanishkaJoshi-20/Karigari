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
    <div className={`flex items-center justify-center transition-all duration-300 ${isOpen ? 'fixed inset-x-0 top-0 z-50 bg-white p-4 shadow-lg' : 'w-auto'}`}>
        {isOpen ? (
            <form 
             className='relative w-full max-w-xl mx-auto' 
             onSubmit={handleSearch}>
              <input 
                type='text' 
                name='search' 
                aria-label='Search products'
                placeholder='Search' 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)}
                className='w-full bg-gray-100 px-4 py-3 rounded-full focus:outline-none shadow-sm placeholder:text-gray-700'/>
            
            <button type='submit' aria-label='Submit search' className='absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-600 hover:text-gray-800'>
                <Search className='h-6 w-6'/>
            </button>
            <button type='button' 
            aria-label='Close search'
            onClick={handleSearchToggle}
            className='absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-600 hover:text-gray-800'>
                <X className='h-6 w-6'/>
            </button>
        </form>) : (
            <button type='button' aria-label='Open search' onClick={handleSearchToggle}>
                <Search className='h-6 w-6'/>
            </button>
        )}
    </div>
  )
}

export default SearchBar