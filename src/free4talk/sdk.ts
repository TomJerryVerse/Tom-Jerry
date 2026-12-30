/**
 * Official Free4Talk External App Integration Protocol adapter.
 * Spec: https://github.com/daoquangphuong/app-store/blob/main/Integration-Protocol.md
 *
 * Works seamlessly both inside a Free4Talk voice room iframe AND standalone
 * (e.g., AI Studio preview or direct browser visit).
 */

export type F4TRole = 'OWNER' | 'GUEST';
export type F4TDisplayMode = 'NORMAL' | 'MINIMIZED';
export type F4TProtocol = 'TCP' | 'UDP';

export interface F4TParticipant {
  id: string;
  role: F4TRole;
}

export interface F4THandlers {
  onMe?: (me: { id: string; role: F4TRole }) => void;
  onParticipants?: (list: F4TParticipant[]) => void;
  onDisplayMode?: (mode: F4TDisplayMode) => void;
  onReady?: () => void;
  onMessage?: (from: string, data: unknown) => void;
}

export interface ProfileUrlOptions {
  size?: number;
  width?: string;
  height?: number;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
}

const DEFAULT_PARENT_ORIGIN = 'https://www.free4talk.com';
const LOCAL_DEV_PARENT_ORIGIN = 'http://localhost:6969';

function detectParentOrigin(): string {
  if (typeof window === 'undefined') return DEFAULT_PARENT_ORIGIN;
  if (window.location.href.startsWith('http://localhost:3456/')) {
    return LOCAL_DEV_PARENT_ORIGIN;
  }
  return DEFAULT_PARENT_ORIGIN;
}

export class Free4TalkClient {
  private parentOrigin: string;
  private handlers: F4THandlers;
  private readySent = false;
  private connected = false;
  private me: { id: string; role: F4TRole | '' } = { id: '', role: '' };
  private participants: F4TParticipant[] = [];
  private listener: (event: MessageEvent) => void;

  constructor(handlers: F4THandlers) {
    this.parentOrigin = detectParentOrigin();
    this.handlers = handlers;
    this.listener = (event: MessageEvent) => this.handleMessage(event);
  }

  public init(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('message', this.listener);
    // Notify Free4Talk Main once if running inside an iframe
    if (!this.readySent && window.parent && window.parent !== window) {
      this.readySent = true;
      try {
        window.parent.postMessage({ cmd: 'READY' }, this.parentOrigin);
      } catch {
        // Standalone iframe context (e.g., AI Studio preview) safely ignores origin mismatch
      }
    }
  }

  public destroy(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('message', this.listener);
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getMe(): { id: string; role: F4TRole | '' } {
    return { ...this.me };
  }

  public getParticipants(): F4TParticipant[] {
    return [...this.participants];
  }

  private handleMessage(event: MessageEvent): void {
    if (event.source !== window.parent) return;
    if (event.origin !== this.parentOrigin) return;
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;

    switch (msg.cmd) {
      case 'ME': {
        this.connected = true;
        const data = msg.data as { id?: string; role?: F4TRole };
        if (data && data.id && data.role) {
          this.me = { id: data.id, role: data.role };
          this.handlers.onMe?.({ id: data.id, role: data.role });
        }
        break;
      }
      case 'PARTICIPANT_LIST': {
        this.connected = true;
        const list = Array.isArray(msg.data) ? (msg.data as F4TParticipant[]) : [];
        this.participants = list;
        this.handlers.onParticipants?.(list);
        break;
      }
      case 'DISPLAY_MODE': {
        this.connected = true;
        if (msg.data === 'NORMAL' || msg.data === 'MINIMIZED') {
          this.handlers.onDisplayMode?.(msg.data);
        }
        break;
      }
      case 'READY': {
        this.connected = true;
        this.handlers.onReady?.();
        break;
      }
      case 'MESSAGE': {
        if (typeof msg.from === 'string') {
          this.handlers.onMessage?.(msg.from, msg.data);
        }
        break;
      }
      default:
        break;
    }
  }

  public send(to: string | string[], data: unknown, protocol: F4TProtocol = 'TCP'): void {
    if (!this.connected || typeof window === 'undefined' || !window.parent) return;
    const targets = (Array.isArray(to) ? to : [to]).filter((id) => id && id !== this.me.id);
    if (targets.length === 0) return;
    try {
      window.parent.postMessage(
        {
          cmd: 'MESSAGE',
          protocol,
          to: targets.join('|'),
          data,
        },
        this.parentOrigin,
      );
    } catch {
      // Ignore postMessage failure outside Free4Talk
    }
  }

  public sendToOthers(data: unknown, protocol: F4TProtocol = 'TCP'): void {
    const others = this.participants.map((p) => p.id).filter((id) => id !== this.me.id);
    this.send(others, data, protocol);
  }

  /**
   * Builds the official sandboxed Free4Talk profile iframe URL for displaying
   * participant names or avatars without exposing personal info.
   */
  public getClientProfileUrl(
    type: 'name' | 'avatar',
    id: string,
    styles: Record<string, string> = {},
  ): string {
    const params = new URLSearchParams({ type, id, ...styles });
    return `${this.parentOrigin}/external-app-client.html?${params.toString()}`;
  }
}
