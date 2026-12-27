export const PAGE_QUERY_CONFIG = {
  documents_page: {
    defaultValue: 1,
    deserialize: (value: string | null) => {
      const page = Number(value);
      return Number.isSafeInteger(page) && page > 0 ? page : 1;
    },
  },
  document_acknowledgements_page: {
    defaultValue: 1,
    deserialize: (value: string | null) => {
      const page = Number(value);
      return Number.isSafeInteger(page) && page > 0 ? page : 1;
    },
  },
};
