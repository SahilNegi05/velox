// parser.go implements the server-side RESP (Redis Serialization Protocol) parser.
//
// RESP is the binary-safe text protocol used by Redis.  Every client command
// arrives as a RESP Array of Bulk Strings, e.g.:
//
//	*3\r\n$3\r\nSET\r\n$3\r\nfoo\r\n$3\r\nbar\r\n
//
// The Parser reads one RESP value at a time from a buffered connection and
// returns a normalised Command{Name, Args} struct that conn.go can route to
// the correct store method.
//
// Supported RESP types: Simple Strings (+), Errors (-), Integers (:),
// Bulk Strings ($), and Arrays (*).  Null bulk strings and null arrays are
// handled correctly so ill-formed client requests don't crash the server.
package protocol

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"strconv"
	"strings"
)

type Command struct {
	Name string
	Args []string
}

type Parser struct {
	reader *bufio.Reader
}

func NewParser(r io.Reader) *Parser {
	return &Parser{reader: bufio.NewReader(r)}
}

// --------------------
// Public Parse Method
// --------------------

// Parse reads one RESP value from the connection and returns a normalized Command.
// Redis clients always send commands as RESP Arrays of Bulk Strings.
func (p *Parser) Parse() (*Command, error) {
	value, err := p.parseValue()
	if err != nil {
		return nil, err
	}

	arr, ok := value.([]interface{})
	if !ok {
		return nil, errors.New("ERR Protocol error: expected Array command")
	}

	if len(arr) == 0 {
		return nil, errors.New("ERR empty command")
	}

	cmdName, ok := arr[0].(string)
	if !ok {
		return nil, errors.New("ERR command name must be a bulk string")
	}

	args := make([]string, 0, len(arr)-1)
	for i := 1; i < len(arr); i++ {
		// Null bulk string inside a command array — treat as empty string
		if arr[i] == nil {
			args = append(args, "")
			continue
		}
		arg, ok := arr[i].(string)
		if !ok {
			return nil, errors.New("ERR arguments must be bulk strings")
		}
		args = append(args, arg)
	}

	return &Command{
		Name: strings.ToUpper(cmdName),
		Args: args,
	}, nil
}

// --------------------
// Core RESP Parsing
// --------------------

func (p *Parser) parseValue() (interface{}, error) {
	prefix, err := p.reader.ReadByte()
	if err != nil {
		return nil, err // io.EOF propagates naturally for clean disconnects
	}

	switch prefix {
	case '+':
		return p.parseSimpleString()
	case '-':
		return nil, p.parseError()
	case ':':
		return p.parseInteger()
	case '$':
		return p.parseBulkString()
	case '*':
		return p.parseArray()
	default:
		return nil, fmt.Errorf("ERR unknown RESP type prefix: %q", string(prefix))
	}
}

// readLine reads up to and including \r\n, strips the CRLF, returns the line.
func (p *Parser) readLine() (string, error) {
	line, err := p.reader.ReadString('\n')
	if err != nil {
		return "", err
	}
	if !strings.HasSuffix(line, "\r\n") {
		return "", errors.New("ERR invalid RESP format: missing CRLF")
	}
	return strings.TrimSuffix(line, "\r\n"), nil
}

func (p *Parser) parseSimpleString() (string, error) {
	return p.readLine()
}

// parseError reads the error message and returns it as a Go error.
// The message already contains the error prefix (e.g. "ERR something wrong").
func (p *Parser) parseError() error {
	msg, err := p.readLine()
	if err != nil {
		return err
	}
	return fmt.Errorf("%s", msg) // do NOT prepend "ERR" — it's already in the payload
}

func (p *Parser) parseInteger() (int64, error) {
	line, err := p.readLine()
	if err != nil {
		return 0, err
	}
	num, err := strconv.ParseInt(line, 10, 64)
	if err != nil {
		return 0, errors.New("ERR invalid integer")
	}
	return num, nil
}

func (p *Parser) parseBulkString() (interface{}, error) {
	line, err := p.readLine()
	if err != nil {
		return nil, err
	}

	length, err := strconv.Atoi(line)
	if err != nil {
		return nil, errors.New("ERR invalid bulk string length")
	}

	if length == -1 {
		return nil, nil // Null bulk string ($-1\r\n)
	}

	if length < -1 {
		return nil, errors.New("ERR invalid bulk string length")
	}

	// Read exactly length bytes + CRLF
	data := make([]byte, length+2)
	_, err = io.ReadFull(p.reader, data)
	if err != nil {
		return nil, errors.New("ERR malformed bulk string: could not read expected bytes")
	}

	if string(data[length:]) != "\r\n" {
		return nil, errors.New("ERR invalid bulk string: missing CRLF terminator")
	}

	return string(data[:length]), nil
}

func (p *Parser) parseArray() (interface{}, error) {
	line, err := p.readLine()
	if err != nil {
		return nil, err
	}

	count, err := strconv.Atoi(line)
	if err != nil {
		return nil, errors.New("ERR invalid array length")
	}

	if count == -1 {
		return nil, nil // Null array (*-1\r\n)
	}

	if count < -1 {
		return nil, errors.New("ERR invalid array length")
	}

	result := make([]interface{}, count)
	for i := 0; i < count; i++ {
		val, err := p.parseValue()
		if err != nil {
			return nil, err
		}
		result[i] = val
	}

	return result, nil
}
