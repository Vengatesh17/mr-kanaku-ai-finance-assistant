import { useState, useEffect, useCallback } from 'react';
import { transactionService } from '../services/transactionService';

/**
 * Custom hook to manage transactions and balances.
 */
export function useTransactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadTransactions = useCallback(() => {
    try {
      const data = transactionService.getTransactions();
      setTransactions(data);
    } catch (err) {
      console.error('Failed to load transactions:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
    const unsubscribe = transactionService.subscribe(() => {
      loadTransactions();
    });
    return unsubscribe;
  }, [loadTransactions]);

  const addTransaction = useCallback((transaction) => {
    const newTx = transactionService.addTransaction(transaction);
    loadTransactions();
    return newTx;
  }, [loadTransactions]);

  const deleteTransaction = useCallback((id) => {
    transactionService.deleteTransaction(id);
    loadTransactions();
  }, [loadTransactions]);

  const getBalanceSummary = useCallback(() => {
    return transactionService.getBalanceSummary();
  }, []);

  return {
    transactions,
    loading,
    addTransaction,
    deleteTransaction,
    getBalanceSummary,
    refresh: loadTransactions
  };
}
