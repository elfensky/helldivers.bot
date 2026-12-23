'use client';
import { useState } from 'react';
import Image from 'next/image';
import { getInitials } from '@/shared/utils/avatar.mjs';

/**
 * A user's round picture, or their initials when there is none or it does not
 * load. A stored Discord address stops working when the user changes their picture.
 * @param {object} props - Component props.
 * @param {string | null} props.src - The picture address from `getAvatarUrl`.
 * @param {string | null} [props.name] - The user's display name.
 * @param {number} props.size - Width and height in pixels.
 * @param {string} [props.className] - Extra classes.
 * @param {boolean} [props.priority] - Load the picture early (`next/image`).
 */
export default function Avatar({ src, name, size, className = '', priority = false }) {
    const [failedSrc, setFailedSrc] = useState(/** @type {string | null} */ (null));
    const label = `${name ?? 'User'} avatar`;

    if (!src || src === failedSrc) {
        return (
            <span
                role="img"
                aria-label={label}
                className={`inline-flex shrink-0 items-center justify-center rounded-full bg-surface-4 font-semibold text-text select-none ${className}`}
                style={{
                    width: size,
                    height: size,
                    fontSize: size * 0.42,
                    lineHeight: 1,
                }}
            >
                {getInitials(name)}
            </span>
        );
    }

    return (
        <Image
            src={src}
            alt={label}
            width={size}
            height={size}
            priority={priority}
            onError={() => setFailedSrc(src)}
            className={`rounded-full ${className}`}
        />
    );
}
