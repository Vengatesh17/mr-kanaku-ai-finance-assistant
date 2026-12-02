export const formatCurrency = (amount, decimals = 2) => {
  const numeric = typeof amount === 'number' ? amount : parseFloat(amount) || 0;
  const absVal = Math.abs(numeric);
  const formatted = absVal.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  return numeric < 0 ? `-₹${formatted}` : `₹${formatted}`;
};

export const formatIndianNumber = (num, decimals = 0) => {
  const numeric = typeof num === 'number' ? num : parseFloat(num) || 0;
  return numeric.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
};

export const formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

export const formatCompactNumber = (number) => {
  const num = typeof number === 'number' ? number : parseFloat(number) || 0;
  return new Intl.NumberFormat('en-IN', {
    notation: 'compact',
    compactDisplay: 'short'
  }).format(num);
};
