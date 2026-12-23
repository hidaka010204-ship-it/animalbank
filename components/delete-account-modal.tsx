import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { showAlert } from '../lib/alert';
import { deleteAccount } from '../lib/deleteAccount';

const CONFIRM_WORD = '削除';

const DELETED_ITEMS = [
  'アカウント、プロフィール、現在地、通知',
  '自分の投稿と写真',
  '自分が出した里親申請',
  '自分が登録した動物と写真、その動物に届いた申請',
];

type Props = {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => Promise<void>;
};

export function DeleteAccountModal({ visible, onClose, onDeleted }: Props) {
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const canDelete = confirmText.trim() === CONFIRM_WORD && !deleting;

  const close = () => {
    if (deleting) return;
    setConfirmText('');
    onClose();
  };

  const submit = async () => {
    if (!canDelete) return;
    setDeleting(true);
    try {
      const result = await deleteAccount();
      if (result.status === 'pending_applications') {
        showAlert(
          'まだ削除できません',
          `返事を待っている里親申請が${result.count}件あります。「動物情報」の申請管理で返事をしてから、もう一度お試しください。`,
        );
        return;
      }
      if (result.status === 'error') {
        showAlert('削除できませんでした', '時間をおいて、もう一度お試しください。');
        return;
      }
      await onDeleted();
      setConfirmText('');
      onClose();
      showAlert('アカウントを削除しました', 'ご利用ありがとうございました。');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <Text style={styles.title}>アカウントを削除</Text>
          <TouchableOpacity style={styles.close} onPress={close} disabled={deleting} accessibilityLabel="閉じる">
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.warning}>削除すると、元に戻せません。</Text>
          <Text style={styles.heading}>消えるもの</Text>
          {DELETED_ITEMS.map(item => <Text key={item} style={styles.body}>・{item}</Text>)}
          <Text style={styles.heading}>残るもの</Text>
          <Text style={styles.body}>・通報の内容(だれが通報したかの記録は消えます)</Text>
          <Text style={styles.body}>・お問い合わせの内容と、ログインせずに送った投稿や申請。消したいときは、サポートへご連絡ください。</Text>
          <Text style={styles.heading}>確認のため「{CONFIRM_WORD}」と入力してください</Text>
          <TextInput
            style={styles.input}
            value={confirmText}
            onChangeText={setConfirmText}
            placeholder={CONFIRM_WORD}
            placeholderTextColor="#bbb"
            editable={!deleting}
            autoCorrect={false}
          />
          <TouchableOpacity
            style={[styles.button, !canDelete && styles.buttonDisabled]}
            onPress={submit}
            disabled={!canDelete}
            accessibilityRole="button"
          >
            {deleting
              ? <ActivityIndicator color="white" />
              : <Text style={styles.buttonText}>アカウントを削除する</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF8F6' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 20, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#eee',
  },
  title: { fontSize: 17, fontWeight: '800', color: '#1a1a1a' },
  close: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: '#f0f0f0',
    alignItems: 'center', justifyContent: 'center',
  },
  closeText: { fontSize: 15, color: '#555', fontWeight: '700' },
  content: { padding: 20, paddingBottom: 60 },
  warning: { fontSize: 15, fontWeight: '800', color: '#B91C1C' },
  heading: { fontSize: 14, fontWeight: '800', color: '#1a1a1a', marginTop: 22, marginBottom: 6 },
  body: { fontSize: 14, color: '#555', lineHeight: 22 },
  input: {
    backgroundColor: 'white', borderWidth: 1, borderColor: '#ddd', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#1a1a1a',
  },
  button: { backgroundColor: '#B91C1C', padding: 14, borderRadius: 14, alignItems: 'center', marginTop: 20 },
  buttonDisabled: { backgroundColor: '#c0c0c0' },
  buttonText: { color: 'white', fontSize: 15, fontWeight: '700' },
});
