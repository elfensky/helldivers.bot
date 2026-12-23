// @vitest-environment jsdom
import { describe, test, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Avatar from '@/shared/components/Avatar/Avatar';

const gravatar = 'https://www.gravatar.com/avatar/x';
const provider = 'https://cdn.discordapp.com/avatars/1.png';
const avatar = () => screen.getByRole('img', { name: 'Test User avatar' });

describe('Avatar', () => {
    test('shows the first picture', () => {
        render(<Avatar srcs={[gravatar, provider]} name="Test User" size={48} />);
        expect(avatar()).toHaveAttribute('src', gravatar);
    });

    test('goes from Gravatar to the provider picture to the initials as each one fails', () => {
        render(<Avatar srcs={[gravatar, provider]} name="Test User" size={48} />);
        fireEvent.error(avatar());
        expect(avatar()).toHaveAttribute('src', provider);
        fireEvent.error(avatar());
        expect(avatar()).toHaveTextContent('TU');
    });

    test('shows the initials on a colour when there is no picture', () => {
        render(<Avatar srcs={[]} name="Test User" size={48} />);
        expect(avatar()).toHaveTextContent('TU');
        expect(avatar().style.backgroundColor).not.toBe('');
    });

    test('uses a new address after a failure (the Gravatar switch)', () => {
        const { rerender } = render(
            <Avatar srcs={[provider]} name="Test User" size={48} />,
        );
        fireEvent.error(avatar());
        rerender(<Avatar srcs={[gravatar, provider]} name="Test User" size={48} />);
        expect(avatar()).toHaveAttribute('src', gravatar);
    });
});
