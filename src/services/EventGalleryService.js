const Event = require('../models/Event');
const EventGallery = require('../models/EventGallery');
const { ApiError } = require('../utils');

class EventGalleryService {
  async listByEvent(eventId) {
    const event = await Event.findById(eventId);
    if (!event || event.status === 'DRAFT') {
      throw ApiError.notFound('Event not found');
    }
    const gallery = await EventGallery.findByEventId(eventId);
    return { gallery };
  }

  async create(eventId, data) {
    const event = await Event.findById(eventId);
    if (!event) throw ApiError.notFound('Event not found');

    const url = data.url;
    if (!url) throw ApiError.badRequest('Image is required');

    const dup = await EventGallery.findDuplicateUrl(eventId, url);
    if (dup) throw ApiError.conflict('This image already exists in the gallery');

    return EventGallery.create({
      eventId: Number(eventId),
      url,
      caption: data.caption || null,
      sortOrder: data.sortOrder ?? 0,
    });
  }

  async update(galleryId, data) {
    const existing = await EventGallery.findById(galleryId);
    if (!existing) throw ApiError.notFound('Gallery item not found');

    const updateData = {};
    if (data.caption !== undefined) updateData.caption = data.caption;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    if (data.url !== undefined && data.url) {
      const dup = await EventGallery.findDuplicateUrl(existing.eventId, data.url, existing.id);
      if (dup) throw ApiError.conflict('This image already exists in the gallery');
      updateData.url = data.url;
    }

    return EventGallery.update(galleryId, updateData);
  }

  async delete(galleryId) {
    const existing = await EventGallery.findById(galleryId);
    if (!existing) throw ApiError.notFound('Gallery item not found');
    return EventGallery.delete(galleryId);
  }
}

module.exports = new EventGalleryService();
