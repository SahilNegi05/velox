package store

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"io"
)

const (
	snapMagicPlain = "BJPLN001" // 8 bytes + legacy gob payload
	snapMagicEnc   = "BJENC001" // 8 bytes + nonce + ciphertext
)

func deriveSnapshotKey(master []byte, tenantID string) []byte {
	h := sha256.Sum256(append(append([]byte("ByteJar/snapshot/v1\x00"), []byte(tenantID)...), master...))
	return h[:]
}

func (s *Store) encryptSnapshotBlob(plain []byte) ([]byte, error) {
	if len(s.snapshotMasterKey) != 32 || s.tenantID == "" {
		out := make([]byte, 8+len(plain))
		copy(out, snapMagicPlain)
		copy(out[8:], plain)
		return out, nil
	}
	key := deriveSnapshotKey(s.snapshotMasterKey, s.tenantID)
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return nil, err
	}
	sealed := gcm.Seal(nonce, nonce, plain, nil)
	out := make([]byte, 8+len(sealed))
	copy(out, snapMagicEnc)
	copy(out[8:], sealed)
	return out, nil
}

func (s *Store) decryptSnapshotBlob(data []byte) ([]byte, error) {
	if len(data) < 8 {
		return nil, errors.New("snapshot too small")
	}
	switch string(data[:8]) {
	case snapMagicEnc:
		if len(s.snapshotMasterKey) != 32 || s.tenantID == "" {
			return nil, errors.New("encrypted snapshot requires SNAPSHOT_ENCRYPTION_KEY and tenant context")
		}
		key := deriveSnapshotKey(s.snapshotMasterKey, s.tenantID)
		block, err := aes.NewCipher(key)
		if err != nil {
			return nil, err
		}
		gcm, err := cipher.NewGCM(block)
		if err != nil {
			return nil, err
		}
		ct := data[8:]
		if len(ct) < gcm.NonceSize() {
			return nil, errors.New("corrupt encrypted snapshot")
		}
		return gcm.Open(nil, ct[:gcm.NonceSize()], ct[gcm.NonceSize():], nil)
	case snapMagicPlain:
		return data[8:], nil
	default:
		// Legacy unwrapped gob
		return data, nil
	}
}
