import {
  clampVolume,
  type AudioDeviceInfo,
  type AudioRouteResponse,
  type AudioRouteState,
  type RouteStatus,
  type TabSessionInfo
} from '../shared/types';

interface SinkCapableAudioContext extends AudioContext {
  setSinkId?: (sinkId: string) => Promise<void>;
}

interface InternalTabSession {
  tabId: number;
  title: string;
  stream: MediaStream;
  context: SinkCapableAudioContext;
  sourceNode: MediaStreamAudioSourceNode;
  gainNode: GainNode;
  volume: number;
  muted: boolean;
  sinkId: string;
  routeStatus: RouteStatus;
  statusNote?: string;
}

interface TabCaptureConstraints extends MediaTrackConstraints {
  mandatory: {
    chromeMediaSource: 'tab';
    chromeMediaSourceId: string;
  };
}

export class AudioRouteSessionManager {
  private readonly sessions = new Map<number, InternalTabSession>();
  private devices: AudioDeviceInfo[] = [];

  constructor() {
    if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
      navigator.mediaDevices.addEventListener('devicechange', () => {
        void this.handleDeviceChange();
      });
    }
  }

  private isSetSinkIdSupported(): boolean {
    const proto = AudioContext.prototype as SinkCapableAudioContext;
    return typeof proto.setSinkId === 'function';
  }

  async refreshDevices(): Promise<AudioDeviceInfo[]> {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
      this.devices = [];
      return this.devices;
    }

    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const outputs = all.filter((d) => d.kind === 'audiooutput');
      this.devices = outputs.map((d, index) => ({
        deviceId: d.deviceId,
        label: d.label || (d.deviceId === 'default' ? 'System Default' : `Output ${index + 1}`)
      }));
    } catch {
      this.devices = [];
    }
    return this.devices;
  }

  private async handleDeviceChange(): Promise<void> {
    await this.refreshDevices();
    const availableIds = new Set(this.devices.map((d) => d.deviceId));

    for (const session of this.sessions.values()) {
      if (session.sinkId !== '' && session.sinkId !== 'default' && !availableIds.has(session.sinkId)) {
        session.muted = true;
        session.gainNode.gain.value = 0;
        session.routeStatus = 'muted_disconnected';
        session.statusNote = 'Dispositivo desconectado. Confirma para usar salida predeterminada.';
      }
    }
  }

  getState(): AudioRouteState {
    const sessions: TabSessionInfo[] = Array.from(this.sessions.values()).map((s) => {
      const info: TabSessionInfo = {
        tabId: s.tabId,
        title: s.title,
        volume: s.volume,
        muted: s.muted,
        sinkId: s.sinkId,
        routeStatus: s.routeStatus
      };
      if (s.statusNote) {
        info.statusNote = s.statusNote;
      }
      return info;
    });

    return {
      sessions,
      devices: this.devices,
      setSinkIdSupported: this.isSetSinkIdSupported()
    };
  }

  async startCapture(tabId: number, title: string, streamId: string): Promise<AudioRouteResponse> {
    if (this.sessions.has(tabId)) {
      return {
        state: this.getState(),
        error: 'Esta pestaña ya está siendo controlada.'
      };
    }

    await this.refreshDevices();

    const audioConstraint: TabCaptureConstraints = {
      mandatory: {
        chromeMediaSource: 'tab',
        chromeMediaSourceId: streamId
      }
    };

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: audioConstraint,
      video: false
    });

    const context = new AudioContext() as SinkCapableAudioContext;
    if (context.state === 'suspended') {
      await context.resume();
    }

    const sourceNode = context.createMediaStreamSource(stream);
    const gainNode = context.createGain();
    gainNode.gain.value = 1;

    sourceNode.connect(gainNode);
    gainNode.connect(context.destination);

    const session: InternalTabSession = {
      tabId,
      title: title.trim() || `Pestaña ${tabId}`,
      stream,
      context,
      sourceNode,
      gainNode,
      volume: 1,
      muted: false,
      sinkId: '',
      routeStatus: 'default'
    };

    for (const track of stream.getAudioTracks()) {
      track.addEventListener('ended', () => {
        void this.releaseTab(tabId);
      });
    }

    this.sessions.set(tabId, session);
    return { state: this.getState() };
  }

  setVolume(tabId: number, volume: number): AudioRouteResponse {
    const session = this.sessions.get(tabId);
    if (!session) {
      return { state: this.getState(), error: 'Sesión no encontrada.' };
    }
    const clamped = clampVolume(volume);
    session.volume = clamped;
    if (!session.muted) {
      session.gainNode.gain.value = clamped;
    }
    return { state: this.getState() };
  }

  setMute(tabId: number, muted: boolean): AudioRouteResponse {
    const session = this.sessions.get(tabId);
    if (!session) {
      return { state: this.getState(), error: 'Sesión no encontrada.' };
    }
    session.muted = muted;
    session.gainNode.gain.value = muted ? 0 : session.volume;
    return { state: this.getState() };
  }

  async setSink(tabId: number, sinkId: string): Promise<AudioRouteResponse> {
    const session = this.sessions.get(tabId);
    if (!session) {
      return { state: this.getState(), error: 'Sesión no encontrada.' };
    }

    if (typeof session.context.setSinkId !== 'function') {
      session.routeStatus = 'unavailable';
      session.statusNote = 'setSinkId no disponible en este navegador.';
      return {
        state: this.getState(),
        error: 'La selección de salida física (setSinkId) no está disponible.'
      };
    }

    try {
      await session.context.setSinkId(sinkId);
      session.sinkId = sinkId;
      session.routeStatus = sinkId === '' || sinkId === 'default' ? 'default' : 'routed';
      delete session.statusNote;
      return { state: this.getState() };
    } catch {
      session.routeStatus = 'unavailable';
      session.statusNote = 'No se pudo cambiar la salida (permiso o dispositivo).';
      return {
        state: this.getState(),
        error: 'No se pudo cambiar el dispositivo de salida.'
      };
    }
  }

  async confirmFallbackSink(tabId: number): Promise<AudioRouteResponse> {
    const session = this.sessions.get(tabId);
    if (!session) {
      return { state: this.getState(), error: 'Sesión no encontrada.' };
    }
    if (typeof session.context.setSinkId === 'function') {
      try {
        await session.context.setSinkId('');
      } catch {
        // Keep fallback to system default when original device is gone.
      }
    }
    session.sinkId = '';
    session.muted = false;
    session.gainNode.gain.value = session.volume;
    session.routeStatus = 'default';
    delete session.statusNote;
    return { state: this.getState() };
  }

  async releaseTab(tabId: number): Promise<AudioRouteResponse> {
    const session = this.sessions.get(tabId);
    if (!session) {
      return { state: this.getState() };
    }
    this.sessions.delete(tabId);

    session.sourceNode.disconnect();
    session.gainNode.disconnect();
    for (const track of session.stream.getTracks()) {
      track.stop();
    }
    if (session.context.state !== 'closed') {
      await session.context.close();
    }
    return { state: this.getState() };
  }

  async releaseAll(): Promise<AudioRouteResponse> {
    const ids = Array.from(this.sessions.keys());
    await Promise.all(ids.map((id) => this.releaseTab(id)));
    return { state: this.getState() };
  }
}
