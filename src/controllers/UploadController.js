const { asyncHandler, ok, ApiError } = require('../utils');
const { upload, fileToUrl } = require('../middleware/upload');

class UploadController {
  avatar = [upload.single('avatar'), asyncHandler(async (req, res) => {
    const avatarUrl = fileToUrl(req);
    if (!avatarUrl) throw ApiError.badRequest('No file provided');

    ok(res, {
      avatar: avatarUrl,
      filename: req.file.filename,
      size: req.file.size,
    }, 201);
  })];
}

module.exports = new UploadController();
