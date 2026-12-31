import { ref, shallowRef, computed, onBeforeUnmount, watch, type Ref } from "vue";
import { io } from "socket.io-client";
import { useVolumeStorage } from "./useVolumeStorage";
import { useSoundEffects } from "./useSoundEffects";
import { useSoundboard } from "./useSoundboard";
import type { MicSound, TalkSound } from "../../desktop/src/talkSounds";
import { useChat, type ChatMessage } from "./useChat";
import { useSharedPlayer } from "./useSharedPlayer";
import { useMicrophone } from "./useMicrophone";
import { useAudioAnalyzer } from "./useAudioAnalyzer";
import { useTicTacToe } from "./useTicTacToe";
import { useCoinFlip } from "./useCoinFlip";
import { useRPS } from "./useRPS";
import { watchPeerRoute, type PeerRoute, type PeerStats } from "@/lib/peerRoute";

function getSocketUrl(): string {
  // В dev используем тот же origin — Vite проксирует /socket.io на бэкенд (избегаем SSL на порту 8000)
  if (import.meta.env.DEV) return window.location.origin;
  return window.location.origin;
}

export interface Participant {
  id: string;
  route: PeerRoute;
  stats?: PeerStats;
  userName: string;
  stream?: MediaStream;
  volume: number;
  muted?: boolean;
  muteStatus?: { isMuted: boolean; isTotalMuted: boolean };
  streaming?: { isVideoEnabled: boolean; isScreenSharing: boolean };
  /** Dummy audio element so browser allows playback from MediaStream (autoplay policy) */
  audioElement?: HTMLAudioElement;
}

export type RoomParticipant = Participant & { isSpeaking: boolean; audioLevel: number };
export type { ChatMessage };

export function useVoiceRoom({ stopOnDisconnect = false, pushToTalk = ref(false) }: {
  stopOnDisconnect?: boolean;
  pushToTalk?: Ref<boolean>;
} = {}) {
  const { saveVolume, getVolume: getStorageVolume } = useVolumeStorage();
  const { playJoinSound, playLeaveSound, playMicSound, initAudioContext } = useSoundEffects();
  const socket = shallowRef<ReturnType<typeof io> | null>(null);
  const myId = ref<string | null>(null);
  const myStream = ref<MediaStream | null>(null);
  const participants = ref<Map<string, Participant>>(new Map());
  const roomId = ref("");
  const userName = ref("");
  const isTotalMuted = ref(localStorage.getItem("isTotalMuted") === "true");
  const manualMute = ref(localStorage.getItem("isMuted") === "true");
  const talking = ref(false);
  const isMuted = computed(() => isTotalMuted.value || (pushToTalk.value ? !talking.value : manualMute.value));
  const isVideoEnabled = ref(false);
  const isScreenSharing = ref(false);
  const currentFacingMode = ref<"user" | "environment">("user");
  const cameraTrack = ref<MediaStreamTrack | null>(null);
  const screenTrack = ref<MediaStreamTrack | null>(null);
  const isConnected = ref(false);
  const connectionLost = ref(false);
  const joinFailure = ref<"full" | "invalid" | "rate-limited" | null>(null);
  const favoriteToken = shallowRef<string>();
  const error = ref<string | null>(null);

  const { messages, setupChatListeners, sendMessage, getAttachment, clearMessages, setMessages } = useChat(socket, roomId);
  const { playSound, activeSound, soundboardVolume } = useSoundboard(socket, isConnected, isTotalMuted, initAudioContext);
  const { sharedPlayerState, setupSharedPlayerListeners, sendPlayerCommand, clearPlayerState, setPlayerState } = useSharedPlayer(socket, roomId);
  const { ticTacToeState, setupTicTacToeListeners, sendTicTacToeAction, clearTicTacToeState, setTicTacToeState } = useTicTacToe(socket, roomId);
  const { coinFlipState, setupCoinFlipListeners, sendCoinFlipAction, clearCoinFlipState, setCoinFlipState } = useCoinFlip(socket, roomId);
  const { rpsState, setupRPSListeners, sendRPSAction, clearRPSState, setRPSState } = useRPS(socket, roomId);
  const { volumeKing, speakingMap, audioLevelMap, setupAudioAnalyzerListeners, trackSpeaking, stopTrackingSpeaking, clearAudioAnalyzerState, setVolumeKing } = useAudioAnalyzer(socket, roomId, myId, userName, (id) => participants.value.get(id)?.userName);



  const participantList = computed<RoomParticipant[]>(() =>
    Array.from(participants.value.values()).map((p) => ({
      ...p,
      volume: getVolume(p.id),
      isSpeaking: speakingMap.value[p.id] || false,
      audioLevel: audioLevelMap.value[p.id] || 0,
    })),
  );

  const isLocalSpeaking = computed(() =>
    myId.value ? !!speakingMap.value[myId.value] : false,
  );
  const localAudioLevel = computed(() =>
    myId.value ? audioLevelMap.value[myId.value] || 0 : 0,
  );

  const peerVolumes = ref<Record<string, number>>({});

  function getVolume(peerId: string): number {
    return peerVolumes.value[peerId] ?? 100;
  }

  function setVolume(peerId: string, value: number) {
    peerVolumes.value = { ...peerVolumes.value, [peerId]: value };
    const p = participants.value.get(peerId);
    if (p) {
      setRemoteStreamVolume(peerId, value);
      saveVolume(p.userName, value);
    }
  }

  const peerConnections = ref<Map<string, RTCPeerConnection>>(new Map());
  const diagnosticsOpen = ref(false);
  const routeWatchers = new Map<string, () => void>();

  function closePeer(id: string) {
    routeWatchers.get(id)?.();
    routeWatchers.delete(id);
    peerConnections.value.get(id)?.close();
    peerConnections.value.delete(id);
  }

  /** ICE candidates received before remoteDescription is set — drain after setRemoteDescription */
  const iceCandidateQueues = ref<Map<string, RTCIceCandidateInit[]>>(new Map());
  const currentIceServers = ref<RTCIceServer[]>([
    {
      urls: "turn:82.202.143.156:3478",
      username: "jamal",
      credential: "supersecretpassword",
    },
  ]);

  const {
    noiseMode, noisePending, noiseNotice, supportsStandard,
    startMicrophone, stopMicrophone, setNoiseMode,
    checking, checkLevel, checkError, toggleMicCheck, stopCheck,
  } = useMicrophone(isMuted, replaceAudio, () => {
    if (myId.value) stopTrackingSpeaking(myId.value);
    // getAudioTracks() still lists ended tracks. Keep any active video streams.
    if (myStream.value) myStream.value = new MediaStream(myStream.value.getVideoTracks());
  }, () => {
    talking.value = false;
    manualMute.value = true;
  });

  const hasMicrophone = computed(() => !!myStream.value?.getAudioTracks().length);
  const roomMuted = computed(() => isMuted.value || checking.value);
  watch([roomMuted, isTotalMuted], updateMuteStatus);
  watch(isTotalMuted, () => {
    for (const id of participants.value.keys()) setRemoteStreamVolume(id, getVolume(id));
  });
  // A held key never changes the user's normal microphone preference.
  watch(pushToTalk, () => { talking.value = false; }, { flush: "sync" });
  watch([manualMute, isTotalMuted], ([muted, totalMuted]) => {
    try {
      localStorage.setItem("isMuted", String(muted));
      localStorage.setItem("isTotalMuted", String(totalMuted));
    } catch (error) {
      console.warn("[Microphone] Failed to save mute preferences", error);
    }
  });

  async function replaceAudio(track: MediaStreamTrack) {
    const stream = myStream.value;
    const previous = stream?.getAudioTracks()[0];
    if (!stream || !previous) return;

    // New peers must see the same track while existing senders switch.
    stream.removeTrack(previous);
    stream.addTrack(track);
    const senders = () => Array.from(peerConnections.value.values()).flatMap(pc => pc.getSenders());
    const results = await Promise.allSettled(
      senders().filter(s => s.track === previous).map(s => s.replaceTrack(track)),
    );
    if (!myStream.value?.getAudioTracks().includes(track)) return;
    const failure = results.find(result => result.status === "rejected");
    if (failure) {
      // The stream may have been rebuilt by a concurrent camera/screen toggle.
      myStream.value?.removeTrack(track);
      myStream.value?.addTrack(previous);
      await Promise.allSettled(
        senders().filter(s => s.track === track).map(s => s.replaceTrack(previous)),
      );
      throw failure.reason;
    }
    // An analyser failure must not undo an already completed WebRTC switch.
    if (myId.value && myStream.value) {
      try {
        trackSpeaking(myId.value, myStream.value);
      } catch (error) {
        console.warn("[Microphone] Failed to restart audio meter", error);
      }
    }
  }

  /** Drain queued ICE candidates for a peer after setRemoteDescription. */
  async function drainIceQueue(peerId: string, pc: RTCPeerConnection) {
    const queue = iceCandidateQueues.value.get(peerId);
    if (!queue?.length) return;
    console.log(
      "[WebRTC] Draining ICE queue for",
      peerId,
      "candidates:",
      queue.length,
    );
    for (const c of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
        console.log("[WebRTC] addIceCandidate (from queue) ok for", peerId);
      } catch (err) {
        console.warn(
          "[WebRTC] addIceCandidate (from queue) failed for",
          peerId,
          err,
        );
      }
    }
    iceCandidateQueues.value.delete(peerId);
    iceCandidateQueues.value = new Map(iceCandidateQueues.value);
  }

  function setRemoteStreamVolume(peerId: string, volume: number) {
    const p = participants.value.get(peerId);
    if (p?.audioElement) {
      p.audioElement.volume = (isTotalMuted.value ? 0 : volume) / 100;
    }
  }

  function updateStreamingStatus() {
    socket.value?.emit("update-streaming-status", {
      isVideoEnabled: isVideoEnabled.value,
      isScreenSharing: isScreenSharing.value,
    });
  }

  function updateMuteStatus() {
    socket.value?.emit("update-mute-status", {
      isMuted: roomMuted.value,
      isTotalMuted: isTotalMuted.value,
    });
  }

  function createPeerConnection(
    remoteId: string,
    remoteName: string,
    streamingStatus?: { isVideoEnabled: boolean; isScreenSharing: boolean },
    muteStatus?: { isMuted: boolean; isTotalMuted: boolean },
  ) {
    if (peerConnections.value.has(remoteId)) {
      const pc = peerConnections.value.get(remoteId)!;
      const p = participants.value.get(remoteId);
      if (p) {
        if (streamingStatus) p.streaming = streamingStatus;
        if (muteStatus) p.muteStatus = muteStatus;

        // Sync tracks if status changed via offer
        if (p.stream && streamingStatus) {
          let changed = false;
          p.stream.getVideoTracks().forEach((track) => {
            const label = track.label.toLowerCase();
            const isScreen =
              label.includes("screen") || label.includes("window");
            if (isScreen && !streamingStatus.isScreenSharing) {
              p.stream?.removeTrack(track);
              changed = true;
            } else if (!isScreen && !streamingStatus.isVideoEnabled) {
              p.stream?.removeTrack(track);
              changed = true;
            }
          });
          if (changed) {
            p.stream = new MediaStream(p.stream.getTracks());
          }
        }

        participants.value = new Map(participants.value);
      }
      return pc;
    }
    const pc = new RTCPeerConnection({
      iceServers: currentIceServers.value,
    });
    peerConnections.value.set(remoteId, pc);

    const initialVolume = getStorageVolume(remoteName);
    peerVolumes.value[remoteId] = initialVolume;

    const participant: Participant = {
      id: remoteId,
      route: "connecting",
      userName: remoteName,
      volume: initialVolume,
      streaming: streamingStatus || {
        isVideoEnabled: false,
        isScreenSharing: false,
      },
      muteStatus: muteStatus || {
        isMuted: false,
        isTotalMuted: false,
      },
    };
    participants.value.set(remoteId, participant);
    participants.value = new Map(participants.value);
    routeWatchers.set(remoteId, watchPeerRoute(pc, diagnosticsOpen, (route, stats) => {
      const peer = participants.value.get(remoteId);
      if (!peer) return;
      peer.route = route;
      peer.stats = stats;
    }));

    // If remote participant is already streaming, we must ensure we can receive video.
    // In modern WebRTC, each video track needs its own transceiver slot in the SDP.
    if (streamingStatus?.isVideoEnabled) {
      pc.addTransceiver("video", { direction: "recvonly" });
    }
    if (streamingStatus?.isScreenSharing) {
      pc.addTransceiver("video", { direction: "recvonly" });
    }

    pc.ontrack = (e) => {
      console.log(
        "[WebRTC] ontrack from",
        remoteId,
        "kind:",
        e.track.kind,
        "streamId:",
        e.streams?.[0]?.id,
      );

      e.track.onmute = () => {
        console.log("[WebRTC] track muted", e.track.kind, remoteId);
      };

      e.track.onunmute = () => {
        console.log("[WebRTC] track unmuted", e.track.kind, remoteId);
      };

      e.track.onended = () => {
        console.log("[WebRTC] track ended", e.track.kind, remoteId);
        if (participant.stream) {
          participant.stream.removeTrack(e.track);
          participant.stream = new MediaStream(participant.stream.getTracks());
          participants.value = new Map(participants.value);
        }
      };

      let stream = participant.stream;
      if (!stream) {
        stream = e.streams?.[0] ?? new MediaStream();
        participant.stream = stream;
      }
      if (!stream.getTracks().includes(e.track)) {
        stream.addTrack(e.track);
        participant.stream = new MediaStream(stream.getTracks());
      }

      trackSpeaking(remoteId, participant.stream!);

      if (e.track.kind === "audio" && !participant.audioElement) {
        const audioEl = new Audio();
        audioEl.autoplay = true;
        audioEl.setAttribute("playsinline", "true");
        audioEl.srcObject = stream;
        audioEl.volume = (isTotalMuted.value ? 0 : getVolume(remoteId)) / 100;
        document.body.appendChild(audioEl);
        audioEl
          .play()
          .catch((err) =>
            console.warn("[WebRTC] audio play failed for", remoteId, err),
          );
        participant.audioElement = audioEl;
      }

      participants.value = new Map(participants.value);
    };

    pc.onicecandidate = (e) => {
      if (e.candidate && socket.value) {
        console.log("[WebRTC] onicecandidate -> send to", remoteId);
        socket.value.emit("ice-candidate", {
          to: remoteId,
          candidate: e.candidate,
        });
      }
    };

    // Add our tracks for both initiator and responder so both sides send audio
    if (myStream.value) {
      myStream.value
        .getTracks()
        .forEach((track) => pc.addTrack(track, myStream.value!));
    }

    return pc;
  }

  async function join(rId: string, uName: string) {
    roomId.value = rId;
    userName.value = uName;
    joinFailure.value = null;
    favoriteToken.value = undefined;
    error.value = null;
    initAudioContext();
    try {
      const audio = await startMicrophone();
      if (!audio || audio.readyState === "ended") return;
      myStream.value = new MediaStream([audio]);
    } catch {
      stopMicrophone();
      error.value = "Нет доступа к микрофону";
      return;
    }

    // try {
    //   // Calling the REST API TO fetch the TURN Server Credentials
    //   const response = await fetch("https://jamal_4_fun.metered.live/api/v1/turn/credentials?apiKey=4fcbcce99bf52f2cf449625475c0eb849f0d");

    //   // Saving the response in the iceServers array
    //   currentIceServers.value = await response.json();
    // } catch (err) {
    //   console.error("[WebRTC] Failed to fetch TURN servers:", err);
    // }

    const s = io(getSocketUrl());
    socket.value = s;

    s.on("disconnect", () => {
      if (socket.value !== s) return;
      connectionLost.value = !!myId.value || stopOnDisconnect;
      isConnected.value = false;
      // Desktop hides its indicator on disconnect. Never leave live P2P senders behind.
      if (stopOnDisconnect) leave();
    });

    s.on(
      "joined",
      async ({
        yourId,
        favoriteToken: token,
        participants: list,
        volumeKing: roomKing,
        messages: roomMessages,
        sharedPlayerState: roomSharedPlayerState,
        ticTacToeState: roomTicTacToeState,
        coinFlipState: roomCoinFlipState,
        rpsState: roomRpsState,
      }: {
        yourId: string;
        favoriteToken?: string;
        participants: {
          id: string;
          userName: string;
          streaming: { isVideoEnabled: boolean; isScreenSharing: boolean };
          muteStatus: { isMuted: boolean; isTotalMuted: boolean };
        }[];
        volumeKing?: { id: string; name: string; maxVolume: number } | null;
        messages: ChatMessage[];
        sharedPlayerState?: typeof sharedPlayerState.value;
        ticTacToeState?: typeof ticTacToeState.value;
        coinFlipState?: typeof coinFlipState.value;
        rpsState?: typeof rpsState.value;
      }) => {
        if (socket.value !== s) return;
        myId.value = yourId;
        favoriteToken.value = token;
        connectionLost.value = false;
        isConnected.value = true;
        playJoinSound();
        setMessages(roomMessages || []);
        if (roomSharedPlayerState) {
          setPlayerState(roomSharedPlayerState);
        }
        if (roomTicTacToeState) {
          setTicTacToeState(roomTicTacToeState);
        }
        if (roomKing) {
          setVolumeKing(roomKing);
        }
        if (roomCoinFlipState) {
          setCoinFlipState(roomCoinFlipState);
        }
        if (roomRpsState) {
          setRPSState(roomRpsState);
        }
        if (myStream.value) {
          trackSpeaking(yourId, myStream.value);
        }
        for (const p of list) {
          if (socket.value !== s) return;
          peerVolumes.value[p.id] = 100;
          const pc = createPeerConnection(p.id, p.userName, p.streaming, p.muteStatus);
          console.log("[WebRTC] createOffer for", p.id);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          s.emit("offer", { to: p.id, offer });
        }
      },
    );

    s.on("room-full", () => {
      joinFailure.value = "full";
      leave();
    });

    s.on("join-error", ({ code }: { code: "invalid" | "rate-limited" }) => {
      joinFailure.value = code;
      leave();
    });

    setupSharedPlayerListeners(s);
    setupTicTacToeListeners(s);
    setupCoinFlipListeners(s);
    setupRPSListeners(s);
    setupAudioAnalyzerListeners(s);
    setupChatListeners(s);

    s.on(
      "participant-joined",
      async ({
        id: remoteId,
        userName: remoteName,
        streaming: remoteStreaming,
        muteStatus: remoteMuteStatus,
      }: {
        id: string;
        userName: string;
        streaming: { isVideoEnabled: boolean; isScreenSharing: boolean };
        muteStatus: { isMuted: boolean; isTotalMuted: boolean };
      }) => {
        peerVolumes.value[remoteId] = 100;
        playJoinSound();
        createPeerConnection(remoteId, remoteName, remoteStreaming, remoteMuteStatus);
      },
    );

    s.on(
      "streaming-status-updated",
      ({
        id,
        streaming,
      }: {
        id: string;
        streaming: { isVideoEnabled: boolean; isScreenSharing: boolean };
      }) => {
        const p = participants.value.get(id);
        if (p) {
          p.streaming = streaming;

          // Clean up tracks that shouldn't be here according to new status
          if (p.stream) {
            let changed = false;
            p.stream.getVideoTracks().forEach((track) => {
              const label = track.label.toLowerCase();
              const isScreen =
                label.includes("screen") || label.includes("window");

              if (isScreen && !streaming.isScreenSharing) {
                p.stream?.removeTrack(track);
                changed = true;
              } else if (!isScreen && !streaming.isVideoEnabled) {
                p.stream?.removeTrack(track);
                changed = true;
              }
            });

            if (changed) {
              p.stream = new MediaStream(p.stream.getTracks());
            }
          }

          participants.value = new Map(participants.value);
        }
      },
    );

    s.on(
      "mute-status-updated",
      ({
        id,
        muteStatus,
      }: {
        id: string;
        muteStatus: { isMuted: boolean; isTotalMuted: boolean };
      }) => {
        const p = participants.value.get(id);
        if (p) {
          p.muteStatus = muteStatus;
          participants.value = new Map(participants.value);
        }
      },
    );



    s.on("participant-left", ({ id: remoteId }: { id: string }) => {
      const p = participants.value.get(remoteId);
      playLeaveSound();
      if (p?.audioElement) {
        p.audioElement.pause();
        p.audioElement.srcObject = null;
        p.audioElement.remove(); // Remove from DOM
      }
      closePeer(remoteId);
      iceCandidateQueues.value.delete(remoteId);
      iceCandidateQueues.value = new Map(iceCandidateQueues.value);
      participants.value.delete(remoteId);
      participants.value = new Map(participants.value);
      delete peerVolumes.value[remoteId];
      stopTrackingSpeaking(remoteId);
    });

    s.on(
      "offer",
      async ({
        from: remoteId,
        userName: remoteName,
        offer,
        streaming: remoteStreaming,
      }: {
        from: string;
        userName: string;
        offer: RTCSessionDescriptionInit;
        streaming?: { isVideoEnabled: boolean; isScreenSharing: boolean };
      }) => {
        const pc = createPeerConnection(remoteId, remoteName, remoteStreaming);
        console.log("[WebRTC] setRemoteDescription(offer) for", remoteId);
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        await drainIceQueue(remoteId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        s.emit("answer", { to: remoteId, answer });
      },
    );

    s.on(
      "answer",
      async ({
        from: remoteId,
        answer,
      }: {
        from: string;
        answer: RTCSessionDescriptionInit;
      }) => {
        const pc = peerConnections.value.get(remoteId);
        if (pc) {
          console.log("[WebRTC] setRemoteDescription(answer) for", remoteId);
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
          await drainIceQueue(remoteId, pc);
        }
      },
    );

    s.on(
      "ice-candidate",
      async ({
        from: remoteId,
        candidate,
      }: {
        from: string;
        candidate: RTCIceCandidateInit;
      }) => {
        if (!candidate) return;
        const pc = peerConnections.value.get(remoteId);
        if (!pc) return;
        if (!pc.remoteDescription) {
          const queue = iceCandidateQueues.value.get(remoteId) ?? [];
          queue.push(candidate);
          iceCandidateQueues.value.set(remoteId, queue);
          iceCandidateQueues.value = new Map(iceCandidateQueues.value);
          console.log(
            "[WebRTC] ICE candidate queued for",
            remoteId,
            "queue size:",
            queue.length,
          );
          return;
        }
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
          console.log("[WebRTC] addIceCandidate ok for", remoteId);
        } catch (err) {
          console.warn("[WebRTC] addIceCandidate failed for", remoteId, err);
        }
      },
    );

    s.emit("join-room", {
      roomId: rId,
      userName: uName,
      muteStatus: { isMuted: roomMuted.value, isTotalMuted: isTotalMuted.value },
    });
  }



  function leave() {
    const current = socket.value;
    socket.value = null;
    current?.disconnect();
    stopMicrophone();
    myStream.value = null;
    cameraTrack.value?.stop();
    cameraTrack.value = null;
    screenTrack.value?.stop();
    screenTrack.value = null;
    participants.value.forEach((p) => {
      if (p.audioElement) {
        p.audioElement.pause();
        p.audioElement.srcObject = null;
        p.audioElement.remove();
      }
    });
    for (const id of peerConnections.value.keys()) closePeer(id);
    iceCandidateQueues.value.clear();
    iceCandidateQueues.value = new Map();
    participants.value.clear();
    stopTrackingSpeaking();
    myId.value = null;
    favoriteToken.value = undefined;
    isConnected.value = false;
    isVideoEnabled.value = false;
    isScreenSharing.value = false;
    if (!connectionLost.value) roomId.value = "";
    userName.value = "";
    peerVolumes.value = {};
    clearMessages();
    clearPlayerState();
    clearTicTacToeState();
    clearCoinFlipState();
    clearRPSState();
    clearAudioAnalyzerState();
  }

  function setTalking(held: boolean, sound: TalkSound, volume: number) {
    if (!pushToTalk.value || talking.value === held) return;
    if (held && (!isConnected.value || !hasMicrophone.value || checking.value || isTotalMuted.value)) return;
    talking.value = held;
    playMicSound(held, sound, volume);
  }

  function toggleMute(sound: MicSound = 'off', volume = 1) {
    if (pushToTalk.value || checking.value || !hasMicrophone.value) return;
    manualMute.value = !isMuted.value;
    if (!manualMute.value) isTotalMuted.value = false;
    playMicSound(!isMuted.value, sound, volume);
  }

  function toggleTotalMute() {
    isTotalMuted.value = !isTotalMuted.value;

    // Синхронизируем состояние микрофона с тотальным мутом
    talking.value = false;
    if (!pushToTalk.value) manualMute.value = isTotalMuted.value || !hasMicrophone.value;

    if (isTotalMuted.value) stopCheck();
  }

  // The permission prompt or screen picker may outlive the connection.
  function canCapture(stream?: MediaStream) {
    if (socket.value && (!stopOnDisconnect || isConnected.value)) return true;
    stream?.getTracks().forEach(track => track.stop());
    return false;
  }

  async function toggleVideo() {
    if (!canCapture()) return;
    if (isVideoEnabled.value && cameraTrack.value) {
      isVideoEnabled.value = false;
      cameraTrack.value.stop();
      if (myStream.value) {
        myStream.value.removeTrack(cameraTrack.value);
        myStream.value = new MediaStream(myStream.value.getTracks());
      }
      updateStreamingStatus();
      for (const [remoteId, pc] of peerConnections.value) {
        const sender = pc
          .getSenders()
          .find((s) => s.track === cameraTrack.value);
        if (sender) pc.removeTrack(sender);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.value?.emit("offer", {
          to: remoteId,
          offer,
          streaming: {
            isVideoEnabled: isVideoEnabled.value,
            isScreenSharing: isScreenSharing.value,
          },
        });
      }
      cameraTrack.value = null;
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: currentFacingMode.value },
        });
        if (!canCapture(stream)) return;
        const track = stream.getVideoTracks()[0];
        if (!track) throw new Error("No video track");
        isVideoEnabled.value = true;
        cameraTrack.value = track;
        if (!myStream.value) myStream.value = new MediaStream();
        myStream.value.addTrack(track);
        myStream.value = new MediaStream(myStream.value.getTracks());
        updateStreamingStatus();
        for (const [remoteId, pc] of peerConnections.value) {
          pc.addTrack(track, myStream.value);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.value?.emit("offer", {
            to: remoteId,
            offer,
            streaming: {
              isVideoEnabled: isVideoEnabled.value,
              isScreenSharing: isScreenSharing.value,
            },
          });
        }
      } catch (err) {
        console.error("[WebRTC] Failed to get video track", err);
        error.value = "Нет доступа к камере";
      }
    }
  }

  async function switchCamera() {
    currentFacingMode.value =
      currentFacingMode.value === "user" ? "environment" : "user";
    if (isVideoEnabled.value) {
      // If video is enabled, we need to stop current track and start new one
      await toggleVideo(); // turn off
      await toggleVideo(); // turn on with new mode
    }
  }

  async function toggleScreenShare() {
    if (!canCapture()) return;
    if (isScreenSharing.value && screenTrack.value) {
      isScreenSharing.value = false;
      screenTrack.value.stop();
      if (myStream.value) {
        myStream.value.removeTrack(screenTrack.value);
        myStream.value = new MediaStream(myStream.value.getTracks());
      }
      updateStreamingStatus();
      for (const [remoteId, pc] of peerConnections.value) {
        const sender = pc
          .getSenders()
          .find((s) => s.track === screenTrack.value);
        if (sender) pc.removeTrack(sender);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.value?.emit("offer", {
          to: remoteId,
          offer,
          streaming: {
            isVideoEnabled: isVideoEnabled.value,
            isScreenSharing: isScreenSharing.value,
          },
        });
      }
      screenTrack.value = null;
    } else {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
        if (!canCapture(stream)) return;
        const track = stream.getVideoTracks()[0];
        if (!track) throw new Error("No screen track");

        isScreenSharing.value = true;
        screenTrack.value = track;

        // Handle native browser "Stop sharing" button
        track.onended = () => {
          if (isScreenSharing.value) {
            toggleScreenShare();
          }
        };

        if (!myStream.value) {
          myStream.value = new MediaStream();
        }
        myStream.value.addTrack(track);
        myStream.value = new MediaStream(myStream.value.getTracks());
        updateStreamingStatus();

        for (const [remoteId, pc] of peerConnections.value) {
          pc.addTrack(track, myStream.value);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.value?.emit("offer", {
            to: remoteId,
            offer,
            streaming: {
              isVideoEnabled: isVideoEnabled.value,
              isScreenSharing: isScreenSharing.value,
            },
          });
        }
      } catch (err) {
        console.error("[WebRTC] Failed to get screen share", err);
        if (!isScreenSharing.value) {
          // Ignore cancellation errors
        }
      }
    }
  }

  function resetAllGames() {
    socket.value?.emit('reset-all-games', { roomId: roomId.value });
  }

  onBeforeUnmount(leave);

  return {
    myId,
    myStream,
    hasMicrophone,
    participants: participantList,
    diagnosticsOpen,
    peerVolumes,
    isLocalSpeaking,
    localAudioLevel,
    volumeKing,
    getVolume,
    setVolume,
    roomId,
    userName,
    isMuted: roomMuted,
    manualMute,
    checking,
    checkLevel,
    checkError,
    toggleMicCheck,
    isTotalMuted,
    isVideoEnabled,
    currentFacingMode,
    isScreenSharing,
    noiseMode,
    noisePending,
    noiseNotice,
    supportsStandard,
    isConnected,
    connectionLost,
    joinFailure,
    favoriteToken,
    error,
    messages,
    sharedPlayerState,
    ticTacToeState,
    coinFlipState,
    rpsState,
    join,
    leave,
    sendMessage,
    getAttachment,
    playSound,
    activeSound,
    soundboardVolume,
    sendPlayerCommand,
    sendTicTacToeAction,
    sendCoinFlipAction,
    sendRPSAction,
    cameraTrack,
    screenTrack,
    toggleMute,
    setTalking,
    toggleTotalMute,
    toggleVideo,
    switchCamera,
    toggleScreenShare,
    setNoiseMode,
    resetAllGames,
  };
}
