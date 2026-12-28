import { describe, expect, it } from 'vitest';
import {
  findBatchDuplicateIndexes,
  findDuplicateQuestion,
  questionBankPart,
  type BankQuestion,
} from '@/lib/admin/question-uniqueness';

function q(partial: Partial<BankQuestion> & Pick<BankQuestion, 'questionEn' | 'questionHi'>): BankQuestion {
  return {
    category: 'Computer Science',
    optionAEn: 'HTML',
    optionBEn: 'Linux',
    optionCEn: 'SMTP',
    optionDEn: 'Router',
    correctOption: 'A',
    ...partial,
  };
}

describe('question uniqueness', () => {
  it('keeps Language, GS, and subject questions in separate banks', () => {
    expect(questionBankPart('Language — English')).toBe('LANGUAGE');
    expect(questionBankPart('Language — Hindi')).toBe('LANGUAGE');
    expect(questionBankPart('General Studies — Geography')).toBe('GENERAL_STUDIES');
    expect(questionBankPart('Computer Science')).toBe('SUBJECT');
  });

  it('flags an exact repeat from an earlier paper in the same series', () => {
    const existing = q({
      questionEn: 'Which language is used to create web pages?',
      questionHi: 'वेब पेज बनाने के लिए कौन सी भाषा उपयोग होती है?',
    });
    const candidate = q({
      questionEn: 'Which language is used to create web pages?',
      questionHi: 'वेब पेज बनाने के लिए कौन सी भाषा प्रयोग होती है?',
    });
    expect(findDuplicateQuestion(candidate, [existing])?.kind).toBe('exact');
  });

  it('flags a near-duplicate rewrite of the same question', () => {
    const existing = q({
      questionEn: 'What type of operating system is Linux?',
      questionHi: 'Linux किस प्रकार का ऑपरेटिंग सिस्टम है?',
      optionAEn: 'Open source',
      correctOption: 'A',
    });
    const candidate = q({
      questionEn: 'Linux is which type of operating system?',
      questionHi: 'Linux किस तरह का ऑपरेटिंग सिस्टम है?',
      optionAEn: 'Open source',
      correctOption: 'A',
    });
    expect(findDuplicateQuestion(candidate, [existing])?.kind).toBe('near');
  });

  it('does not treat different matching questions as duplicates', () => {
    const existing = q({
      questionEn: 'Which of the following pairs is correctly matched? CPU — Processor',
      questionHi: 'निम्नलिखित में से कौन सा युग्म सही सुमेलित है? सीपीयू — प्रोसेसर',
      optionAEn: 'CPU — Processor',
      correctOption: 'A',
    });
    const candidate = q({
      questionEn: 'Which of the following pairs is correctly matched? RAM — Memory',
      questionHi: 'निम्नलिखित में से कौन सा युग्म सही सुमेलित है? रैम — मेमोरी',
      optionAEn: 'RAM — Memory',
      correctOption: 'A',
    });
    expect(findDuplicateQuestion(candidate, [existing])).toBeNull();
  });

  it('flags the same question even when it appears in GS and the subject part', () => {
    const existing = q({
      category: 'General Studies — Indian National Movement',
      questionEn:
        'Arrange the following events in chronological order: Non-Cooperation Movement, Quit India Movement, Civil Disobedience Movement, Jallianwala Bagh Massacre',
      questionHi:
        'निम्नलिखित घटनाओं को क्रम में लगाएं: असहयोग आंदोलन, भारत छोड़ो आंदोलन, सविनय अवज्ञा आंदोलन, जलियांवाला बाग हत्याकांड',
    });
    const candidate = q({
      category: 'History',
      questionEn:
        'Arrange the following events in chronological order: Non-Cooperation Movement, Quit India Movement, Civil Disobedience Movement, Jallianwala Bagh Massacre',
      questionHi:
        'निम्नलिखित घटनाओं को क्रम में लगाएं: असहयोग आंदोलन, भारत छोड़ो आंदोलन, सविनय अवज्ञा आंदोलन, जलियांवाला बाग हत्याकांड',
    });
    expect(findDuplicateQuestion(candidate, [existing])?.kind).toBe('exact');
  });

  it('does not treat different Hindi synonym questions as duplicates', () => {
    const existing = q({
      category: 'Language — Hindi',
      questionEn: "Choose the correct synonym of 'happy'.",
      questionHi: "निम्नलिखित में से 'खुश' का सही पर्यायवाची चुनिए।",
      optionAEn: 'joyful',
      correctOption: 'A',
    });
    const candidate = q({
      category: 'Language — Hindi',
      questionEn: "Choose the correct synonym of 'sad'.",
      questionHi: "निम्नलिखित में से 'दुखी' का सही पर्यायवाची चुनिए।",
      optionAEn: 'sorrowful',
      correctOption: 'A',
    });
    expect(findDuplicateQuestion(candidate, [existing])).toBeNull();
  });

  it('does not treat different spelling questions as duplicates', () => {
    const existing = q({
      category: 'Language — English',
      questionEn: 'Identify the correctly spelled word: accomodate.',
      questionHi: 'सही वर्तनी वाला शब्द पहचानिए: accomodate.',
    });
    const candidate = q({
      category: 'Language — English',
      questionEn: 'Identify the correctly spelled word: occurrence.',
      questionHi: 'सही वर्तनी वाला शब्द पहचानिए: occurrence.',
    });
    expect(findDuplicateQuestion(candidate, [existing])).toBeNull();
  });

  it('flags the same short fact asked again with different wording', () => {
    const existing = q({
      category: 'Language — English',
      questionEn: "Which of the following words is the antonym of 'happy'?",
      questionHi: "निम्नलिखित में से कौन सा शब्द 'खुश' का विलोम है?",
      optionAEn: 'Sad',
      correctOption: 'A',
    });
    const candidate = q({
      category: 'Language — English',
      questionEn: "What is the correct antonym of 'happy'?",
      questionHi: "'खुश' का सही विलोम शब्द क्या है?",
      optionAEn: 'Sad',
      correctOption: 'A',
    });
    expect(findDuplicateQuestion(candidate, [existing])).not.toBeNull();
  });

  it('flags a later question in the same batch when it repeats an earlier one', () => {
    const questions = [
      q({
        questionEn: 'Which protocol is used to send emails?',
        questionHi: 'ईमेल भेजने के लिए कौन सा प्रोटोकॉल उपयोग होता है?',
        optionAEn: 'SMTP',
        correctOption: 'A',
      }),
      q({
        questionEn: 'Which protocol is used to send emails?',
        questionHi: 'ईमेल भेजने के लिए कौन सा प्रोटोकॉल प्रयोग होता है?',
        optionAEn: 'SMTP',
        correctOption: 'A',
      }),
    ];
    expect(findBatchDuplicateIndexes(questions, [])).toEqual([1]);
  });

  it('flags a later History question that repeats an earlier GS question on the same paper', () => {
    const questions = [
      q({
        category: 'General Studies — Indian National Movement',
        questionEn: 'Arrange the following events in chronological order: Non-Cooperation Movement and Quit India Movement',
        questionHi: 'निम्नलिखित घटनाओं को क्रम में लगाएं: असहयोग आंदोलन और भारत छोड़ो आंदोलन',
      }),
      q({
        category: 'History',
        questionEn: 'Arrange the following events in chronological order: Non-Cooperation Movement and Quit India Movement',
        questionHi: 'निम्नलिखित घटनाओं को क्रम में लगाएं: असहयोग आंदोलन और भारत छोड़ो आंदोलन',
      }),
    ];
    expect(findBatchDuplicateIndexes(questions, [])).toEqual([1]);
  });
});
