use crate::network::node::KnitNetworkNode;
use crate::network::protocol::KnitSyncMessage;
use crate::vault::identity::{PeerProfileSummary, UserProfile};

impl KnitNetworkNode {
    async fn collect_senders(&self) -> Vec<tokio::sync::mpsc::Sender<KnitSyncMessage>> {
        let lock = self.active_peers.read().await;
        lock.values().map(|s| s.send_tx.clone()).collect()
    }

    /// Diffuse une mise à jour Yjs CRDT à l'ensemble des pairs connectés
    pub async fn broadcast_yjs_update(&self, doc_id: &str, update: &[u8]) {
        let msg = KnitSyncMessage::YjsUpdate {
            doc_id: doc_id.to_string(),
            update: update.to_vec(),
        };

        for tx in self.collect_senders().await {
            let _ = tx.send(msg.clone()).await;
        }
    }

    /// Diffuse la présence / curseur collaboratif (Yjs Awareness) sans head-of-line blocking
    pub async fn broadcast_awareness(&self, doc_id: &str, awareness: &[u8]) {
        let msg = KnitSyncMessage::YjsAwareness {
            doc_id: doc_id.to_string(),
            awareness: awareness.to_vec(),
        };

        for tx in self.collect_senders().await {
            let _ = tx.try_send(msg.clone());
        }
    }

    /// Émet une requête de rattrapage Yjs SyncStep1 (avec son StateVector) vers tous les pairs connectés
    pub async fn send_sync_step1(&self, doc_id: &str, state_vector: &[u8]) {
        let msg = KnitSyncMessage::SyncStep1 {
            doc_id: doc_id.to_string(),
            state_vector: state_vector.to_vec(),
        };
        for tx in self.collect_senders().await {
            let _ = tx.send(msg.clone()).await;
        }
    }

    /// Répond à une requête SyncStep1 avec les deltas calculés SyncStep2 au pair cible uniquement
    pub async fn send_sync_step2(&self, peer_id: &str, doc_id: &str, update: &[u8]) {
        let msg = KnitSyncMessage::SyncStep2 {
            doc_id: doc_id.to_string(),
            update: update.to_vec(),
        };

        let tx_opt = {
            let lock = self.active_peers.read().await;
            lock.iter()
                .find(|(pubkey, _)| pubkey.to_string() == peer_id)
                .map(|(_, session)| session.send_tx.clone())
        };
        if let Some(tx) = tx_opt {
            let _ = tx.send(msg).await;
        }
    }

    /// Diffuse la mise à jour du profil utilisateur aux pairs connectés
    pub async fn broadcast_profile_update(&self, profile: &UserProfile) {
        let summary = PeerProfileSummary::from_profile(profile);
        let msg = KnitSyncMessage::ProfileUpdate { profile: summary };
        for tx in self.collect_senders().await {
            let _ = tx.send(msg.clone()).await;
        }
    }

}
