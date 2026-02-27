// writer.go provides helpers for writing RESP-formatted responses back to a
// Redis client over a buffered TCP connection.
//
// Each method encodes one of the five RESP data types:
//   - WriteSimpleString → "+OK\r\n"       (short, non-binary status replies)
//   - WriteError        → "-ERR msg\r\n"  (command or protocol errors)
//   - WriteInteger      → ":42\r\n"       (counts, TTLs, booleans as 0/1)
//   - WriteBulkString   → "$n\r\n...\r\n" (binary-safe value payloads)
//   - WriteNil          → "$-1\r\n"       (null / key-not-found sentinel)
//   - WriteArray        → "*n\r\n..."     (lists of bulk strings)
//
// Always call Flush() after writing a full response so the bytes leave the
// kernel buffer and reach the client promptly.
package protocol

import (
	"bufio"
	"fmt"
	"io"
)

type Writer struct {
	writer *bufio.Writer
}

func NewWriter(w io.Writer) *Writer {
	return &Writer{writer: bufio.NewWriter(w)}
}

// WriteSimpleString writes: +OK\r\n
// Use for short, non-binary status replies (e.g. "OK", "PONG").
func (w *Writer) WriteSimpleString(s string) error {
	_, err := w.writer.WriteString("+" + s + "\r\n")
	return err
}

// WriteError writes: -ERR some message\r\n
// The msg should include the error prefix, e.g. "ERR unknown command".
func (w *Writer) WriteError(msg string) error {
	_, err := w.writer.WriteString("-" + msg + "\r\n")
	return err
}

// WriteInteger writes: :1000\r\n
func (w *Writer) WriteInteger(i int64) error {
	_, err := w.writer.WriteString(fmt.Sprintf(":%d\r\n", i))
	return err
}

// WriteBulkString writes: $6\r\nfoobar\r\n
// Use for binary-safe string values.
func (w *Writer) WriteBulkString(s string) error {
	_, err := w.writer.WriteString(fmt.Sprintf("$%d\r\n%s\r\n", len(s), s))
	return err
}

// WriteNil writes a null bulk string: $-1\r\n
// Used when a key does not exist (e.g. GET on missing key).
func (w *Writer) WriteNil() error {
	_, err := w.writer.WriteString("$-1\r\n")
	return err
}

// WriteArray writes a RESP array of bulk strings: *2\r\n$3\r\nfoo\r\n$3\r\nbar\r\n
// Pass nil to write a null array (*-1\r\n).
func (w *Writer) WriteArray(items []string) error {
	if items == nil {
		_, err := w.writer.WriteString("*-1\r\n")
		return err
	}

	_, err := w.writer.WriteString(fmt.Sprintf("*%d\r\n", len(items)))
	if err != nil {
		return err
	}

	for _, item := range items {
		if err := w.WriteBulkString(item); err != nil {
			return err
		}
	}
	return nil
}

// Flush flushes the buffered writer to the underlying connection.
// Must be called after every command response.
func (w *Writer) Flush() error {
	return w.writer.Flush()
}
