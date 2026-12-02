import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { Content, Category } from '../api/types';
import { searchContent, getCategories, MOCK_ALL_CONTENT, MOCK_CATEGORIES } from '../api/client';
import { MovieCard } from '../components/common/MovieCard';

const PAGE_SIZE_OPTIONS = [12, 24, 48, 96];
const STORAGE_KEY_PAGE_SIZE = 'ms_browse_page_size';

function getInitialPageSize(): number {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY_PAGE_SIZE));
    if (PAGE_SIZE_OPTIONS.includes(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 24;
}

/**
 * Generates a compact page number list with ellipsis for large page counts.
 * Returns numbers (1-based) or 'ellipsis'.
 */
function buildPageNumbers(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);

  return pages;
}

export const BrowsePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [allMatchingContent, setAllMatchingContent] = useState<Content[]>(MOCK_ALL_CONTENT);
  const [categories, setCategories] = useState<Category[]>(MOCK_CATEGORIES);
  const [isLoading, setIsLoading] = useState(false);
  const [pageSize, setPageSize] = useState<number>(getInitialPageSize);

  const query = searchParams.get('q') || '';
  const typeFilter = searchParams.get('type') || '';
  const categoryFilter = searchParams.get('category') || '';
  const sortOption = searchParams.get('sort') || 'rating';
  const rawPage = Number(searchParams.get('page') || '1');
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  useEffect(() => {
    async function loadCategories() {
      try {
        const cats = await getCategories();
        setCategories(cats);
      } catch {
        // Fallback handled
      }
    }
    loadCategories();
  }, []);

  useEffect(() => {
    async function fetchResults() {
      setIsLoading(true);
      try {
        // Fetch up to backend MAX_LIMIT (200) so total pages & instant client paging work cleanly
        const res = await searchContent({
          q: query || undefined,
          type: typeFilter || undefined,
          category: categoryFilter || undefined,
          sort: sortOption,
          limit: 200,
          offset: 0
        });
        setAllMatchingContent(res.content);
      } catch {
        // Fallback handled
      } finally {
        setIsLoading(false);
      }
    }
    fetchResults();
  }, [query, typeFilter, categoryFilter, sortOption]);

  const totalItems = allMatchingContent.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const pagedContent = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return allMatchingContent.slice(start, start + pageSize);
  }, [allMatchingContent, safePage, pageSize]);

  const pageNumbers = useMemo(
    () => buildPageNumbers(safePage, totalPages),
    [safePage, totalPages]
  );

  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, totalItems);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const goToPage = (targetPage: number, scrollTop = false) => {
    const clamped = Math.max(1, Math.min(targetPage, totalPages));
    const next = new URLSearchParams(searchParams);
    if (clamped <= 1) {
      next.delete('page');
    } else {
      next.set('page', String(clamped));
    }
    setSearchParams(next);
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    try {
      localStorage.setItem(STORAGE_KEY_PAGE_SIZE, String(newSize));
    } catch {
      // Ignore storage errors
    }
    goToPage(1, false);
  };

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const renderPaginationBar = (position: 'top' | 'bottom') => (
    <div className={`browse-pagination-bar ${position === 'top' ? 'top' : 'bottom'}`}>
      <div className="pagination-summary">
        Showing <strong>{startIndex}–{endIndex}</strong> of <strong>{totalItems}</strong>{' '}
        {totalItems === 1 ? 'title' : 'titles'}
        <span className="pagination-divider">•</span>
        <span>
          Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
        </span>
      </div>

      <div className="pagination-controls-group">
        <div className="pagination-pages-list" role="navigation" aria-label="Catalog pages">
          <button
            type="button"
            onClick={() => goToPage(safePage - 1, position === 'bottom')}
            disabled={safePage <= 1}
            className="btn-page-nav"
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
            <span className="btn-page-nav-label">Prev</span>
          </button>

          {pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span key={`ellipsis-${idx}`} className="pagination-ellipsis">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => goToPage(item, position === 'bottom')}
                className={`btn-page-num ${item === safePage ? 'active' : ''}`}
                aria-current={item === safePage ? 'page' : undefined}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => goToPage(safePage + 1, position === 'bottom')}
            disabled={safePage >= totalPages}
            className="btn-page-nav"
            aria-label="Next page"
          >
            <span className="btn-page-nav-label">Next</span>
            <ChevronRight size={15} />
          </button>
        </div>

        <label className="page-size-picker">
          <span>Per page:</span>
          <select
            value={pageSize}
            onChange={e => handlePageSizeChange(Number(e.target.value))}
            className="page-size-select"
            aria-label="Items per page"
          >
            {PAGE_SIZE_OPTIONS.map(opt => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );

  return (
    <div className="browse-page-container">
      {/* Header & Filter Controls Bar */}
      <div className="browse-header-panel">
        <div>
          <h1 className="browse-main-title">Catalog Explorer</h1>
          <p className="browse-main-sub">
            Filter by media type, categories, tags, or sort by highest rating & release year
          </p>
        </div>

        {/* Live Filter Controls */}
        <div className="browse-filters-grid">
          {/* Search box */}
          <div className="filter-item-search">
            <Search size={16} className="filter-search-icon" />
            <input
              type="text"
              placeholder="Search title, cast, synopsis..."
              value={query}
              onChange={e => updateParam('q', e.target.value)}
              className="filter-search-input"
            />
          </div>

          {/* Media Type */}
          <div className="filter-select-wrap">
            <select
              value={typeFilter}
              onChange={e => updateParam('type', e.target.value)}
              className="filter-select"
            >
              <option value="">All Media Types</option>
              <option value="movie">Movies</option>
              <option value="series">TV Series</option>
              <option value="anime">Anime</option>
              <option value="drama">Drama</option>
            </select>
          </div>

          {/* Category */}
          <div className="filter-select-wrap">
            <select
              value={categoryFilter}
              onChange={e => updateParam('category', e.target.value)}
              className="filter-select"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div className="filter-select-wrap">
            <select
              value={sortOption}
              onChange={e => updateParam('sort', e.target.value)}
              className="filter-select"
            >
              <option value="rating">Top Rated (Descending)</option>
              <option value="year">Newest Release (Year)</option>
              <option value="year_asc">Oldest Classic (Year)</option>
              <option value="title">Alphabetical (A-Z)</option>
            </select>
          </div>

          {/* Reset button */}
          {(query || typeFilter || categoryFilter || sortOption !== 'rating') && (
            <button onClick={handleResetFilters} className="btn-filter-reset">
              <RotateCcw size={14} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Results View */}
      {isLoading ? (
        <div className="catalog-loading-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
            <div key={n} className="skeleton-card" />
          ))}
        </div>
      ) : pagedContent.length > 0 ? (
        <>
          {renderPaginationBar('top')}

          <div className="cards-grid">
            {pagedContent.map(item => (
              <MovieCard key={item.id} content={item} />
            ))}
          </div>

          {renderPaginationBar('bottom')}
        </>
      ) : (
        <div className="no-results-panel">
          <SlidersHorizontal size={40} color="var(--text-muted)" />
          <h3>No matching catalog titles found</h3>
          <p>Try modifying your keyword search or resetting category filters.</p>
          <button onClick={handleResetFilters} className="btn-secondary" style={{ marginTop: '1rem' }}>
            Reset All Filters
          </button>
        </div>
      )}
    </div>
  );
};
