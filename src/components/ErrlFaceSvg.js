'use client';

/**
 * Lightweight vector Errl face SVG (~0.7 KB vs ~25 KB pixel-traced path).
 * Renders crisp at any size without heavy rasterization overhead.
 */
export default function ErrlFaceSvg({
  className = '',
  pathClassName = '',
  strokeWidth = 3.2,
  ariaLabel,
  ariaHidden = true,
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden={ariaHidden ? 'true' : undefined}
      aria-label={!ariaHidden ? ariaLabel : undefined}
      role={!ariaHidden ? 'img' : undefined}
    >
      <circle
        className={pathClassName}
        data-region="face"
        cx="50"
        cy="50"
        r="43"
        fill="#05080f"
        stroke="currentColor"
        strokeWidth={strokeWidth}
      />
      <ellipse
        className={pathClassName}
        data-region="eyeL"
        cx="33.5"
        cy="42"
        rx="8.2"
        ry="13.5"
        transform="rotate(-8 33.5 42)"
        fill="#05080f"
        stroke="currentColor"
        strokeWidth={strokeWidth}
      />
      <ellipse
        className={pathClassName}
        data-region="eyeR"
        cx="66.5"
        cy="41.5"
        rx="8.6"
        ry="13.8"
        transform="rotate(7 66.5 41.5)"
        fill="#05080f"
        stroke="currentColor"
        strokeWidth={strokeWidth}
      />
      <rect
        className={pathClassName}
        data-region="mouth"
        x="34"
        y="69"
        width="31"
        height="11.5"
        rx="5.75"
        fill="#05080f"
        stroke="currentColor"
        strokeWidth={strokeWidth}
      />
    </svg>
  );
}
