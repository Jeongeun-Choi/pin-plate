const readAscii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const colorTableLength = (packed: number) =>
  packed & 0x80 ? 3 * 2 ** ((packed & 0x07) + 1) : 0;

const invalidGif = () => new Error('Invalid GIF image');

const readSubBlocks = (bytes: Uint8Array, start: number) => {
  let offset = start;
  while (offset < bytes.length) {
    const size = bytes[offset++];
    if (size === 0) return offset;
    offset += size;
  }
  throw invalidGif();
};

const readExtension = (bytes: Uint8Array, start: number) => {
  const label = bytes[start + 1];
  const payload = start + 2;
  const end = readSubBlocks(bytes, payload);

  if (label === 0xf9) {
    if (bytes[payload] !== 4 || end !== payload + 6) throw invalidGif();
    return { end, shouldKeep: true };
  }

  if (label === 0x01) {
    if (bytes[payload] !== 12) throw invalidGif();
    return { end, shouldKeep: true };
  }

  // Retain only standard looping applications, with their exact block layout.
  const shouldKeep =
    label === 0xff &&
    end === payload + 17 &&
    bytes[payload] === 11 &&
    ['NETSCAPE2.0', 'ANIMEXTS1.0'].includes(
      readAscii(bytes, payload + 1, 11),
    ) &&
    bytes[payload + 12] === 3 &&
    bytes[payload + 13] === 1;
  return { end, shouldKeep };
};

export const stripGifMetadata = async (file: File): Promise<File> => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const header = readAscii(bytes, 0, 6);
  if (bytes.length < 13 || !['GIF87a', 'GIF89a'].includes(header)) {
    throw invalidGif();
  }

  let offset = 13 + colorTableLength(bytes[10]);
  const blocks = [bytes.subarray(0, offset)];
  let hasImage = false;

  while (offset < bytes.length) {
    const start = offset;
    switch (bytes[offset]) {
      case 0x2c: {
        const imageData = offset + 10 + colorTableLength(bytes[offset + 9]);
        if (imageData >= bytes.length) throw invalidGif();
        offset = readSubBlocks(bytes, imageData + 1);
        blocks.push(bytes.subarray(start, offset));
        hasImage = true;
        break;
      }
      case 0x21: {
        const { end, shouldKeep } = readExtension(bytes, offset);
        offset = end;
        if (shouldKeep) blocks.push(bytes.subarray(start, offset));
        break;
      }
      case 0x3b:
        if (!hasImage) throw invalidGif();
        blocks.push(bytes.subarray(offset, offset + 1));
        return new File(blocks, file.name, { type: 'image/gif' });
      default:
        throw invalidGif();
    }
  }

  throw invalidGif();
};
