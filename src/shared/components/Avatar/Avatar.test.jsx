// @vitest-environment jsdom
import { describe, test, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Avatar from '@/shared/components/Avatar/Avatar';

const image = 'https://cdn.discordapp.com/avatars/1.png';

describe('Avatar', () => {
    test('shows the picture', () => {
        render(<Avatar src={image} name="Test User" size={48} />);
        expect(screen.getByAltText('Test User avatar')).toHaveAttribute('src', image);
        expect(screen.queryByText('TU')).not.toBeInTheDocument();
    });

    test('shows the initials, with the same accessible name, when there is no picture', () => {
        render(<Avatar src={null} name="Test User" size={48} />);
        expect(screen.getByRole('img', { name: 'Test User avatar' })).toHaveTextContent(
            'TU',
        );
    });

    test('shows the initials when the picture does not load (a deleted Discord avatar)', () => {
        render(<Avatar src={image} name="Test User" size={48} />);
        fireEvent.error(screen.getByAltText('Test User avatar'));
        expect(screen.getByRole('img', { name: 'Test User avatar' })).toHaveTextContent(
            'TU',
        );
    });

    test('tries again when the address changes after a failure (the Gravatar switch)', () => {
        const { rerender } = render(<Avatar src={image} name="Test User" size={48} />);
        fireEvent.error(screen.getByAltText('Test User avatar'));
        rerender(<Avatar src="https://www.gravatar.com/x" name="Test User" size={48} />);
        expect(screen.getByAltText('Test User avatar')).toHaveAttribute(
            'src',
            'https://www.gravatar.com/x',
        );
    });
});
