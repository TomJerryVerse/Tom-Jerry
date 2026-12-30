import type { ProfileUrlOptions } from '../free4talk/sdk';

export type GetProfileUrlFn = (
  type: 'name' | 'avatar',
  id: string,
  opts?: ProfileUrlOptions,
) => string;

interface ProfileAvatarProps {
  id: string;
  size: number;
  getProfileUrl: GetProfileUrlFn;
  borderClassName?: string;
}

export function ProfileAvatar({
  id,
  size,
  getProfileUrl,
  borderClassName = 'border-2 border-[#2A211B]',
}: ProfileAvatarProps) {
  const src = id ? getProfileUrl('avatar', id, { size }) : '';

  return (
    <div
      className={`box-content rounded-full bg-[#FAF3E0] overflow-hidden shrink-0 ${borderClassName}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      {src ? (
        <iframe
          src={src}
          width={size}
          height={size}
          scrolling="no"
          sandbox="allow-scripts allow-same-origin"
          title="Player avatar"
          className="block border-0 bg-transparent pointer-events-none"
          style={{
            width: `${size}px`,
            height: `${size}px`,
            border: 'none',
            overflow: 'hidden',
            backgroundColor: 'transparent',
            display: 'block',
          }}
        />
      ) : null}
    </div>
  );
}

interface ProfileNameProps {
  id: string;
  height?: number;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  className?: string;
  getProfileUrl: GetProfileUrlFn;
}

export function ProfileName({
  id,
  height = 20,
  fontSize = 13,
  fontWeight = '700',
  color = '#2A211B',
  textAlign = 'left',
  className = '',
  getProfileUrl,
}: ProfileNameProps) {
  const src = id
    ? getProfileUrl('name', id, {
        width: '100%',
        height,
        fontSize,
        fontWeight,
        color,
        textAlign,
      })
    : '';

  return (
    <div
      className={`overflow-hidden min-w-0 ${className}`}
      style={{ height: `${height}px` }}
    >
      {src ? (
        <iframe
          src={src}
          height={height}
          scrolling="no"
          sandbox="allow-scripts allow-same-origin"
          title="Player name"
          className="block w-full border-0 bg-transparent pointer-events-none"
          style={{
            width: '100%',
            height: `${height}px`,
            border: 'none',
            overflow: 'hidden',
            backgroundColor: 'transparent',
            display: 'block',
          }}
        />
      ) : null}
    </div>
  );
}
