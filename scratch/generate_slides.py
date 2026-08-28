from fpdf import FPDF
import datetime

class PresentationPDF(FPDF):
    def header(self):
        # Background color
        self.set_fill_color(15, 23, 42)  # Dark slate background
        self.rect(0, 0, 297, 210, 'F')
        
    def slide_title(self, title):
        self.set_font('helvetica', 'B', 32)
        self.set_text_color(255, 255, 255)
        self.set_xy(20, 30)
        self.cell(0, 20, title, ln=True)
        # Gradient-like line
        self.set_draw_color(34, 197, 94) # Green
        self.line(20, 55, 277, 55)

    def slide_content(self, text_list):
        self.set_font('helvetica', '', 18)
        self.set_text_color(203, 213, 225) # Light gray
        self.set_xy(20, 70)
        for item in text_list:
            # Bullet point
            self.set_text_color(34, 197, 94)
            self.write(10, "- ")
            self.set_text_color(203, 213, 225)
            self.write(10, item + "\n\n")

    def footer_info(self, page_num):
        self.set_font('helvetica', 'I', 10)
        self.set_text_color(100, 116, 139)
        self.set_xy(20, 190)
        self.cell(0, 10, f"LinkShield: A Multi-Layered Phishing Detection System | AIR 2026 | Slide {page_num}", 0, 0, 'C')

def create_presentation():
    pdf = PresentationPDF(orientation='L', unit='mm', format='A4')
    pdf.set_auto_page_break(auto=False)

    # --- Slide 1: Title ---
    pdf.add_page()
    pdf.set_font('helvetica', 'B', 40)
    pdf.set_text_color(255, 255, 255)
    pdf.set_xy(20, 70)
    pdf.multi_cell(0, 15, "LinkShield: A Multi-Layered Phishing\nDetection System", align='C')
    
    pdf.set_font('helvetica', '', 20)
    pdf.set_text_color(34, 197, 94)
    pdf.set_xy(20, 110)
    pdf.cell(0, 10, "Using Deterministic Heuristics and Content Parsing", ln=True, align='C')
    
    pdf.set_font('helvetica', '', 16)
    pdf.set_text_color(203, 213, 225)
    pdf.set_xy(20, 140)
    pdf.multi_cell(0, 10, "Paper ID: 692\n2nd International Conference on AI and Robotics (AIR 2026)", align='C')
    pdf.footer_info(1)

    # --- Slide 2: Introduction ---
    pdf.add_page()
    pdf.slide_title("Introduction & Problem Statement")
    pdf.slide_content([
        "Phishing: A sophisticated social engineering threat.",
        "Rapid generation of ephemeral URLs bypasses static blacklists.",
        "Traditional sequential detection lacks transparency and speed.",
        "Need for a multi-layered, real-time approach at the edge."
    ])
    pdf.footer_info(2)

    # --- Slide 3: System Overview ---
    pdf.add_page()
    pdf.slide_title("Proposed System Architecture")
    pdf.slide_content([
        "Multi-layered Parallel Orchestrator.",
        "Layer 1: Deterministic Heuristic Analysis (Fastest).",
        "Layer 2: Geographic & Domain Intelligence.",
        "Layer 3: Dynamic Proxy-based Content Parsing.",
        "Layer 4: AI-Powered Semantic Risk Assessment (Gemini)."
    ])
    pdf.footer_info(3)

    # --- Slide 4: Layer 1 - Heuristics ---
    pdf.add_page()
    pdf.slide_title("Deterministic Heuristic Engine")
    pdf.slide_content([
        "14-rule lexicon optimized for O(1) time complexity.",
        "Patterns: @ symbol misuse, IP-based hostnames, Punycode.",
        "Entropy Analysis: Distinguishes sub-brands from malicious paths.",
        "RegEx-based structural anomaly detection."
    ])
    pdf.footer_info(4)

    # --- Slide 5: Layer 2 - Content Parsing ---
    pdf.add_page()
    pdf.slide_title("Dynamic Proxy-based Parsing")
    pdf.slide_content([
        "Bypassing CORS restrictions using custom proxy orchestrators.",
        "Detects <input type='password'> on unverified domains.",
        "Analyzes urgency keywords (e.g., 'immediate', 'suspended').",
        "Cross-references brand logos and impersonated assets."
    ])
    pdf.footer_info(5)

    # --- Slide 6: Layer 3 - AI Scanning ---
    pdf.add_page()
    pdf.slide_title("AI-Powered Deep Scanning")
    pdf.slide_content([
        "Google Gemini API integration for semantic context.",
        "Analyzes the 'intent' of the URL beyond structural rules.",
        "Handles edge cases where heuristics might be ambiguous.",
        "Provides itemized, transparent risk rationales."
    ])
    pdf.footer_info(6)

    # --- Slide 7: Weighted Scoring ---
    pdf.add_page()
    pdf.slide_title("Weighted Scoring Engine")
    pdf.slide_content([
        "Non-linear decision matrix (Penalty Hierarchy).",
        "Content Factors (Wc) assigned higher significance (30-50).",
        "Structural Heuristics (Ws) assigned lower weights (5-15).",
        "Bayesian-inspired normalization for resilient classification."
    ])
    pdf.footer_info(7)

    # --- Slide 8: Implementation ---
    pdf.add_page()
    pdf.slide_title("Implementation & Integration")
    pdf.slide_content([
        "Cross-platform framework: React + Capacitor.",
        "Real-time protection at the computational edge.",
        "Native Android Intent interception for proactive scanning.",
        "Optimized for low-resource mobile environments."
    ])
    pdf.footer_info(8)

    # --- Slide 9: Results ---
    pdf.add_page()
    pdf.slide_title("Experimental Evaluation")
    pdf.slide_content([
        "Evaluated against 2,500 live threat vectors.",
        "94.2% Detection Accuracy | 95.2% F1-score.",
        "Negligible 1.8% False-Positive Rate.",
        "62% Reduction in processing latency (under 6 seconds)."
    ])
    pdf.footer_info(9)

    # --- Slide 10: Conclusion ---
    pdf.add_page()
    pdf.slide_title("Conclusion & Future Work")
    pdf.slide_content([
        "Successful integration of heuristics and content analysis.",
        "Optimized equilibrium between precision and velocity.",
        "Future Work: On-device LLMs for offline semantic analysis.",
        "Expanding to multi-lingual phishing detection."
    ])
    pdf.footer_info(10)

    pdf.output("c:\\Rahul\\Rahul\\backup\\2\\linkshield[pro]\\LinkShield_AIR2026.pdf")
    print("PDF generated successfully: LinkShield_AIR2026.pdf")

if __name__ == "__main__":
    create_presentation()
