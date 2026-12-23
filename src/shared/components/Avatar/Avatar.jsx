'use client';
import { useState } from 'react';
import Image from 'next/image';
import { getAvatarColor, getInitials } from '@/shared/utils/avatar.mjs';

/**
 * A user's round picture: the first address that loads, else their initials on a
 * colour. A stored Discord address stops working when the user changes their picture.
 * @param {object} props - Component props.
 * @param {string[]} props.srcs - The addresses from `getAvatarUrls`, best first.
 * @param {string | null} [props.name] - The user's display name.
 * @param {number} props.size - Width and height in pixels.
 * @param {string} [props.className] - Extra classes.
 * @param {boolean} [props.priority] - Load the picture early (`next/image`).
 */
export default function Avatar({ srcs, name, size, className = '', priority = false }) {
    const [failed, setFailed] = useState(/** @type {string[]} */ ([]));
    const src = srcs.find((s) => !failed.includes(s));
    const label = `${name ?? 'User'} avatar`;

    if (!src) {
        return (
            <span
                role="img"
                aria-label={label}
                className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none ${className}`}
                style={{
                    width: size,
                    height: size,
                    fontSize: size * 0.42,
                    lineHeight: 1,
                    backgroundColor: getAvatarColor(name),
                }}
            >
                {getInitials(name)}
            </span>
        );
    }

    return (
        // The key gives each address its own element, so a late error of the
        // previous picture cannot mark the next one as failed.
        <Image
            key={src}
            src={src}
            alt={label}
            width={size}
            height={size}
            priority={priority}
            onError={() => setFailed((list) => [...list, src])}
            className={`rounded-full ${className}`}
        />
    );
}
