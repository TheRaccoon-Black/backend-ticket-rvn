function parsePagination(query = {}) {
  const DEFAULT_PAGE = 1;
  const DEFAULT_PER_PAGE = 10;
  const MAX_PER_PAGE = 100;

  let page = parseInt(query.page, 10);
  let perPage = parseInt(query.per_page || query.perPage || query.limit, 10);

  if (Number.isNaN(page) || page < 1) page = DEFAULT_PAGE;
  if (Number.isNaN(perPage) || perPage < 1) perPage = DEFAULT_PER_PAGE;
  if (perPage > MAX_PER_PAGE) perPage = MAX_PER_PAGE;

  return {
    page,
    perPage,
    offset: (page - 1) * perPage,
  };
}

function paginateMeta({ page, perPage, total }) {
  const totalPages = Math.ceil(total / perPage) || 1;
  return {
    page,
    perPage,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

module.exports = { parsePagination, paginateMeta };
