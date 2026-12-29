import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { logout } from '@/features/sign-in/api/auth';
import { WithdrawalModal } from '../WithdrawalModal';

const { mockReplace } = vi.hoisted(() => ({ mockReplace: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/features/sign-in/api/auth', () => ({ logout: vi.fn() }));

const mockFetch = vi.fn();

const confirmWithdrawal = () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WithdrawalModal isOpen onClose={vi.fn()} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }));
};

describe('WithdrawalModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', mockFetch);
  });

  it('leaves for sign-in even when logout fails after deletion', async () => {
    mockFetch.mockResolvedValue({ ok: true });
    vi.mocked(logout).mockRejectedValue(new Error('network'));

    confirmWithdrawal();

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/sign-in'));
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/account',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the modal open and shows an error when deletion fails', async () => {
    mockFetch.mockResolvedValue({ ok: false });

    confirmWithdrawal();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '탈퇴 처리에 실패했어요.',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(logout).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
