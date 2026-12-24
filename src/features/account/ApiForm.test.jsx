// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useActionState } from 'react';
import { GenerateApiKeyForm, DeleteApiKeyForm } from '@/features/account/ApiForm';

vi.mock('react', async (importOriginal) => ({
    ...(await importOriginal()),
    useActionState: vi.fn((action, initialState) => [initialState, vi.fn(), false]),
}));
vi.mock('@/features/account/actions.mjs', () => ({
    generateApiKey: vi.fn(),
    deleteApiKey: vi.fn(),
}));
vi.mock('next/form', () => ({
    default: ({ children, action: _, ...props }) => <form {...props}>{children}</form>,
}));

const KEY = '7f3a0000-0000-4000-8000-00000000c01d';
const answer = (state) =>
    vi.mocked(useActionState).mockReturnValueOnce([state, vi.fn(), false]);

describe('GenerateApiKeyForm', () => {
    test('asks what the key is for', () => {
        render(<GenerateApiKeyForm userId="u1" keyIds={['k1']} />);
        expect(screen.getByLabelText('What is the key for?')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Create key' })).toBeInTheDocument();
    });

    test('hides a new key after the user deleted it', () => {
        answer({ data: { id: 'k1', key: KEY } });
        render(<GenerateApiKeyForm userId="u1" keyIds={['k2']} />);
        expect(screen.queryByText(KEY)).toBeNull();
    });

    test('counts the characters, and starts again when React empties the form', () => {
        render(<GenerateApiKeyForm userId="u1" keyIds={['k1']} />);
        const field = screen.getByLabelText('What is the key for?');
        fireEvent.change(field, { target: { value: 'Clan' } });
        expect(screen.getByText(/4\/32/)).toBeInTheDocument();
        fireEvent.reset(field.closest('form'));
        expect(screen.getByText(/0\/32/)).toBeInTheDocument();
    });

    test('shows a new key once, with a way to copy it', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        answer({ data: { id: 'k1', key: KEY } });
        render(<GenerateApiKeyForm userId="u1" keyIds={['k1']} />);
        expect(screen.getByText(KEY)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Copy key' }));
        expect(await screen.findByText('Copied.')).toBeInTheDocument();
        expect(writeText).toHaveBeenCalledExactlyOnceWith(KEY);
        vi.unstubAllGlobals();
    });

    test('says so when the browser does not copy', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('navigator', {});
        answer({ data: { id: 'k1', key: KEY } });
        render(<GenerateApiKeyForm userId="u1" keyIds={['k1']} />);
        fireEvent.click(screen.getByRole('button', { name: 'Copy key' }));
        expect(await screen.findByText(/copy it yourself/)).toBeInTheDocument();
        vi.unstubAllGlobals();
    });

    // The user sees the fifth key only here.
    test('the last possible key stays visible when the form goes away', () => {
        answer({ data: { id: 'k1', key: KEY } });
        render(<GenerateApiKeyForm userId="u1" keyIds={['k1']} isFull />);
        expect(screen.getByText(KEY)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Create key' })).toBeNull();
        expect(screen.getByText(/the maximum/)).toBeInTheDocument();
    });
});

describe('DeleteApiKeyForm', () => {
    beforeEach(() => vi.restoreAllMocks());

    test.each([
        ['sends nothing when the user says no', false],
        ['sends the form when the user agrees', true],
    ])('%s', (_name, agrees) => {
        vi.spyOn(window, 'confirm').mockReturnValue(agrees);
        const sent = vi.fn((event) => {
            const { defaultPrevented } = event;
            event.preventDefault();
            return defaultPrevented;
        });
        document.addEventListener('submit', sent, { once: true });
        render(<DeleteApiKeyForm userId="u1" apikeyId="k1" name="Clan website" />);
        fireEvent.click(screen.getByRole('button', { name: 'Delete Clan website' }));
        expect(window.confirm).toHaveBeenCalledWith(
            expect.stringMatching('Clan website'),
        );
        expect(sent).toHaveReturnedWith(!agrees);
    });
});
