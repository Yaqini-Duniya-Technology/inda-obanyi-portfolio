import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import About from "../components/About";
import Skills from "../components/Skills";
import Projects from "../components/Projects";
import Experience from "../components/Experience";
import Certifications from "../components/Certifications";
import Contact from "../components/Contact";
import Footer from "../components/Footer";
import { EditableSection, Announcement } from "../cms/EditableSection";

function Home() {
  return (
    <div className="min-h-screen bg-black text-white">

      {/* =====================================================
          NAVIGATION
      ====================================================== */}

      <Navbar />


      {/* =====================================================
          MAIN CONTENT
      ====================================================== */}

      <main id="main-content" tabIndex={-1}>

        {/* Hero */}
        <EditableSection id="hero"><Hero /></EditableSection>
        <Announcement />

        {/* About */}
        <EditableSection id="about"><About /></EditableSection>

        {/* Skills */}
        <EditableSection id="skills"><Skills /></EditableSection>

        {/* Projects */}
        <Projects />

        {/* Experience */}
        <EditableSection id="experience"><Experience /></EditableSection>

        {/* Certifications */}
        <EditableSection id="certifications"><Certifications /></EditableSection>

        {/* Contact */}
        <EditableSection id="contact"><Contact /></EditableSection>

      </main>


      {/* =====================================================
          FOOTER
      ====================================================== */}

      <Footer />

    </div>
  );
}

export default Home;