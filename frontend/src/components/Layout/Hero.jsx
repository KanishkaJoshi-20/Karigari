import { motion as Motion } from "framer-motion";
import { Link } from "react-router-dom";
import heroImage from "../../assets/Hero-image.jpeg";

function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#2A2420]">
      {/* Background Image */}
      <img
        src={heroImage}
        alt="Karigari handmade crochet yarn and hooks"
        width={1024}
        height={512}
        loading="eager"
        decoding="async"
        className="block w-full min-h-[340px] h-[55vh] md:h-[75vh] object-cover object-center"
      />

      {/* Overlay */}
      <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
        <Motion.div
          className="text-center text-white px-4"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: {
                staggerChildren: 0.25,
              },
            },
          }}
        >
          {/* Heading */}
          <Motion.h1
            variants={{
              hidden: { opacity: 0, y: 30 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="text-4xl md:text-8xl font-bold tracking-tight uppercase"
          >
            Karigari
          </Motion.h1>

          {/* Subtitle */}
          <Motion.p
            variants={{
              hidden: { opacity: 0, y: 30 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="mt-3 text-lg md:text-2xl tracking-tighter mb-6"
          >
            Handmade Crochet Creations
          </Motion.p>

          {/* Button */}
          <Motion.div
            variants={{
              hidden: { opacity: 0, y: 30 },
              visible: { opacity: 1, y: 0 },
            }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <Link
              to="/collections/all"
              className="inline-block bg-white text-gray-950 px-6 py-2 rounded-sm text-lg
                         hover:scale-105 transition-transform duration-300"
            >
              Shop Now
            </Link>
          </Motion.div>
        </Motion.div>
      </div>
    </section>
  );
}

export default Hero;
