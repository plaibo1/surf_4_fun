import { watch, type Ref } from 'vue'

export type PeerRoute = 'connecting' | 'direct' | 'turn' | 'unknown' | 'disconnected'

const directTypes = new Set(['host', 'srflx', 'prflx'])

function selectedPairs(stats: RTCStatsReport) {
  const pairIds = new Set<string>()
  for (const row of stats.values()) {
    if (row.type === 'transport' && row.selectedCandidatePairId) {
      pairIds.add(row.selectedCandidatePairId)
    }
  }
  // Firefox can mark the active pair itself. A nominated pair alone is insufficient.
  if (!pairIds.size) {
    for (const row of stats.values()) {
      if (row.type === 'candidate-pair' && row.selected) pairIds.add(row.id)
    }
  }

  return Array.from(pairIds, id => stats.get(id))
}

export function selectedRoute(stats: RTCStatsReport): PeerRoute {
  const pairs = selectedPairs(stats)
  let direct = pairs.length > 0
  for (const pair of pairs) {
    const local = stats.get(pair?.localCandidateId)?.candidateType
    const remote = stats.get(pair?.remoteCandidateId)?.candidateType
    if (local === 'relay' || remote === 'relay') return 'turn'
    if (!directTypes.has(local) || !directTypes.has(remote)) direct = false
  }
  return direct ? 'direct' : 'unknown'
}

export interface PeerStats {
  up?: number
  down?: number
  rtt?: number
  received: number
  lost: number
}

// Match each stream separately so a camera stopping cannot erase the audio delta.
export function readPeerStats(stats: RTCStatsReport, previous?: RTCStatsReport): PeerStats {
  const sample: PeerStats = { received: 0, lost: 0 }
  for (const pair of selectedPairs(stats)) {
    if (Number.isFinite(pair?.currentRoundTripTime)) {
      sample.rtt = Math.max(sample.rtt ?? 0, pair.currentRoundTripTime * 1000)
    }
  }
  for (const row of stats.values()) {
    if (row.type !== 'outbound-rtp' && row.type !== 'inbound-rtp') continue
    const last = previous?.get(row.id)
    if (!last || row.timestamp <= last.timestamp) continue
    const sending = row.type === 'outbound-rtp'
    const direction = sending ? 'up' : 'down'
    const field = sending ? 'bytesSent' : 'bytesReceived'
    const bytes = row[field] - last[field]
    // Bits per millisecond = decimal kilobits per second.
    if (bytes >= 0) {
      sample[direction] = (sample[direction] ?? 0) + bytes * 8 / (row.timestamp - last.timestamp)
    }
    if (!sending) {
      const received = row.packetsReceived - last.packetsReceived
      const lost = row.packetsLost - last.packetsLost
      if (received >= 0 && Number.isFinite(lost)) {
        sample.received += received
        sample.lost += Math.max(0, lost)
      }
    }
  }
  return sample
}

export function watchPeerRoute(
  pc: RTCPeerConnection,
  diagnostics: Ref<boolean>,
  update: (route: PeerRoute, stats?: PeerStats) => void,
) {
  let previous: RTCStatsReport | undefined
  let timer: number | undefined
  let revision = 0

  async function refresh() {
    const current = ++revision
    window.clearTimeout(timer)
    if (!diagnostics.value) return update('unknown')
    switch (pc.iceConnectionState) {
      case 'new':
      case 'checking':
        return update('connecting')
      case 'closed':
      case 'failed':
      case 'disconnected':
        return update('disconnected')
    }

    let report: RTCStatsReport | undefined
    try {
      report = await pc.getStats()
    } catch {
      // Some browsers restrict access to candidate details.
    }
    if (current !== revision) return
    const sample = report ? readPeerStats(report, previous) : undefined
    previous = report
    update(report ? selectedRoute(report) : 'unknown', sample)
    // ICE can switch paths without changing its connection state.
    timer = window.setTimeout(refresh, 1000)
  }

  function restart() {
    previous = undefined
    void refresh()
  }
  const stop = watch(diagnostics, restart)
  pc.addEventListener('iceconnectionstatechange', restart)
  void refresh()
  return () => {
    revision++
    window.clearTimeout(timer)
    stop()
    pc.removeEventListener('iceconnectionstatechange', restart)
  }
}
