import Contact from '../models/Contact.js';

export const submitContactForm = async (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body;

    if (!name || !email || !message) {
      res.status(400);
      throw new Error('name, email, and message are required');
    }

    const contactMessage = await Contact.create({
      name,
      email: email.toLowerCase().trim(),
      subject: subject || '',
      message,
    });

    res.status(201).json({
      success: true,
      message: 'Message submitted successfully',
      data: contactMessage,
    });
  } catch (error) {
    next(error);
  }
};

export const getAllMessages = async (req, res, next) => {
  try {
    const messages = await Contact.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
};
