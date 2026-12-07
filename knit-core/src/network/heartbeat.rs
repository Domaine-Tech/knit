use crate::network::node::KnitNetworkNode;
use crate::network::protocol::KnitSyncMessage;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

impl KnitNetworkNode {
    /// Boucle de Heartbeat (Ping toutes les 10s, zéro .await sous verrou, éviction après 3 Pongs manqués)
    pub(crate) async fn heartbeat_loop(self: Arc<Self>) {
        let mut interval = tokio::time::interval(Duration::from_secs(10));
        while *self.is_running.read().await {
            interval.tick().await;
            if !*self.is_running.read().await {
                break;
            }

            let snapshots = {
                let lock = self.active_peers.read().await;
                lock.iter()
                    .map(|(k, s)| {
                        (
                            *k,
                            s.session_id,
                            s.send_tx.clone(),
                            s.last_ping_sent.clone(),
                            s.missed_pongs.clone(),
                            s.conn.clone(),
                            s.info.peer_id.clone(),
                        )
                    })
                    .collect::<Vec<_>>()
            };

            let now_ms = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis() as u64;

            for (peer_key, session_id, send_tx, last_ping_sent, missed_pongs, conn, peer_id_str) in
                snapshots
            {
                let timed_out = {
                    let mut ping_lock = last_ping_sent.lock().await;
                    if ping_lock.is_some() {
                        let misses = missed_pongs.fetch_add(1, Ordering::Relaxed) + 1;
                        misses >= 3
                    } else {
                        *ping_lock = Some(Instant::now());
                        false
                    }
                };

                if timed_out {
                    conn.close(2u32.into(), b"ping_timeout");
                    self.cleanup_peer_session(peer_key, session_id, &peer_id_str)
                        .await;
                    continue;
                }

                let _ = send_tx.try_send(KnitSyncMessage::Ping { timestamp_ms: now_ms });
            }
        }
    }
}
