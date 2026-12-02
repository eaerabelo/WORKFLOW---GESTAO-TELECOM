import React from 'react';

export const SimCardIcon = ({ size = 18, className = '' }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        {/* Corpo do Chip SIM Card com recorte diagonal superior direito */}
        <path d="M6 2h8.5L20 7.5V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" />
        {/* Circuito metálico central do SIM Card */}
        <rect x="8" y="10.5" width="8" height="7.5" rx="1.5" />
        <path d="M12 10.5V18" />
        <path d="M8 14.25h8" />
    </svg>
);
