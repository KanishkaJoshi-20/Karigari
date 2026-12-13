
import { FaEnvelope, FaPhone, FaMapMarkerAlt, FaInstagram } from "react-icons/fa";


const ContactUs = () => {
  return (
    <div className="min-h-screen">
      {/* Hero */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 py-16 px-4 text-center">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">Contact Us</h1>
        <p className="text-gray-600 max-w-2xl mx-auto text-lg">
          Have a question, custom order request, or just want to say hello? We'd love to hear from you.
        </p>
      </div>

      <div className="max-w-5xl mx-auto py-16 px-4 grid grid-cols-1 md:grid-cols-2 gap-12">
        {/* Contact Form */}
        <div>
          <h2 className="text-2xl font-bold mb-6">Send a Message</h2>
          <p className="text-gray-600">For product questions and custom crochet enquiries, message the shop on Instagram. For order support, share your order reference on WhatsApp.</p>
          <a className="mt-4 inline-block rounded bg-black px-4 py-2 text-white" href="https://www.instagram.com/karigari.crochet/" target="_blank" rel="noreferrer">Message Karigari</a>
        </div>

        {/* Contact Info */}
        <div>
          <h2 className="text-2xl font-bold mb-6">Get In Touch</h2>
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-100 text-blue-600 rounded-full">
                <FaEnvelope />
              </div>
              <div>
                <h3 className="font-semibold">Email</h3>
                <a className="break-all underline" href="mailto:kanakkhitoliya123@gmail.com">kanakkhitoliya123@gmail.com</a>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="p-3 bg-green-100 text-green-600 rounded-full">
                <FaPhone />
              </div>
              <div>
                <h3 className="font-semibold">Phone</h3>
                <a className="block underline" href="https://wa.me/917803963389">WhatsApp +91 7803963389</a>
                <a className="underline" href="tel:+919009762041">+91 9009762041</a>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-100 text-red-500 rounded-full">
                <FaMapMarkerAlt />
              </div>
              <div>
                <h3 className="font-semibold">Location</h3>
                <p className="text-gray-600">Indore, Madhya Pradesh, India</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="p-3 bg-pink-100 text-pink-600 rounded-full">
                <FaInstagram />
              </div>
              <div>
                <h3 className="font-semibold">Instagram</h3>
                <p className="text-gray-600">@karigari.crochet</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactUs;
