export type Question = { question: string; answer: string };

export const freeQuestion: Question = {
  question: "Is it free?",
  answer: "Yes. There are no paid plans and you don’t need an account.",
};

export function Faq({ questions }: { questions: Question[] }) {
  return (
    <section className="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Common questions</h2>
      {questions.map(({ question, answer }) => (
        <div key={question}>
          <h3>{question}</h3>
          <p>{answer}</p>
        </div>
      ))}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          inLanguage: "en",
          mainEntity: questions.map(({ question, answer }) => ({
            "@type": "Question",
            name: question,
            acceptedAnswer: { "@type": "Answer", text: answer },
          })),
        }}
      />
    </section>
  );
}

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: first-party JSON-LD with HTML delimiters escaped.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
