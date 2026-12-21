// Intended path: /backend/middleware/upload.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_MIME_TYPES = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/svg+xml': '.svg',
};

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.svg']);

function getUploadsDir() {
  const dir = process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.join(__dirname, '..', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function parseBoundary(contentType) {
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  return match ? (match[1] || match[2]).trim() : null;
}

function splitBufferParts(buffer, boundaryStr) {
  const boundary = Buffer.from(`--${boundaryStr}`);
  const parts = [];
  let start = buffer.indexOf(boundary);

  while (start !== -1) {
    const nextStart = buffer.indexOf(boundary, start + boundary.length);
    if (nextStart === -1) break;

    let partStart = start + boundary.length;
    // Skip leading CRLF after boundary
    if (buffer[partStart] === 0x0d && buffer[partStart + 1] === 0x0a) {
      partStart += 2;
    } else if (buffer[partStart] === 0x2d && buffer[partStart + 1] === 0x2d) {
      // Closing `--boundary--`
      break;
    }

    let partEnd = nextStart;
    // Strip trailing CRLF before next boundary
    if (buffer[partEnd - 2] === 0x0d && buffer[partEnd - 1] === 0x0a) {
      partEnd -= 2;
    }

    if (partEnd > partStart) {
      parts.push(buffer.subarray(partStart, partEnd));
    }

    start = nextStart;
  }

  return parts;
}

/**
 * Parses multipart/form-data uploads without requiring extra npm binaries,
 * writing uploaded image files to the dynamic uploads directory and attaching
 * a non-fixed relative path (`/uploads/<filename>`) on `req.file`.
 * Passes through immediately for JSON requests so endpoints accept both.
 */
function parseImageUpload(fieldName = 'image') {
  return (req, res, next) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
      return next();
    }

    const boundary = parseBoundary(contentType);
    if (!boundary) {
      return res.status(400).json({ message: 'Malformed multipart/form-data boundary.' });
    }

    const chunks = [];
    let totalBytes = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_UPLOAD_BYTES) {
        aborted = true;
        res.status(413).json({ message: 'Image file is too large (maximum 15 MB).' });
        return;
      }
      chunks.push(chunk);
    });

    req.on('error', (err) => {
      if (!aborted) {
        aborted = true;
        res.status(400).json({ message: 'Upload stream error.', error: err.message });
      }
    });

    req.on('end', () => {
      if (aborted) return;

      try {
        const rawBody = Buffer.concat(chunks);
        const parts = splitBufferParts(rawBody, boundary);
        req.body = req.body && typeof req.body === 'object' ? req.body : {};

        const headerSeparator = Buffer.from('\r\n\r\n');

        for (const part of parts) {
          const sepIndex = part.indexOf(headerSeparator);
          if (sepIndex === -1) continue;

          const rawHeaders = part.subarray(0, sepIndex).toString('utf8');
          const content = part.subarray(sepIndex + headerSeparator.length);

          const nameMatch = rawHeaders.match(/name="([^"]+)"/i);
          if (!nameMatch) continue;
          const partName = nameMatch[1];

          const filenameMatch = rawHeaders.match(/filename="([^"]*)"/i);

          if (filenameMatch && partName === fieldName) {
            const originalName = path.basename(filenameMatch[1] || '');
            if (!originalName || content.length === 0) continue;

            const mimeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n;]+)/i);
            const mimetype = mimeMatch ? mimeMatch[1].trim().toLowerCase() : '';
            const rawExt = path.extname(originalName).toLowerCase();

            const ext = ALLOWED_EXTENSIONS.has(rawExt)
              ? rawExt
              : ALLOWED_MIME_TYPES[mimetype];

            if (!ext || (!ALLOWED_MIME_TYPES[mimetype] && !ALLOWED_EXTENSIONS.has(rawExt))) {
              return res.status(400).json({
                message: 'Unsupported image format. Please upload a JPG, PNG, WebP, GIF, AVIF, or SVG image.',
              });
            }

            const uniqueFilename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
            const uploadsDir = getUploadsDir();
            const destinationPath = path.join(uploadsDir, uniqueFilename);

            fs.writeFileSync(destinationPath, content);

            req.file = {
              originalname: originalName,
              filename: uniqueFilename,
              mimetype: mimetype || 'application/octet-stream',
              size: content.length,
              path: destinationPath,
              buffer: Buffer.from(content),
              relativeUrl: `/uploads/${uniqueFilename}`,
            };
          } else if (!filenameMatch) {
            req.body[partName] = content.toString('utf8');
          }
        }

        return next();
      } catch (err) {
        return res.status(400).json({ message: 'Failed to process uploaded image.', error: err.message });
      }
    });
  };
}

module.exports = {
  parseImageUpload,
  getUploadsDir,
};
