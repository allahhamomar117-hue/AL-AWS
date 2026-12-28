const arabicOnes = [
  'صفر',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];

const arabicTens = [
  '',
  '',
  'عشرون',
  'ثلاثون',
  'أربعون',
  'خمسون',
  'ستون',
  'سبعون',
  'ثمانون',
  'تسعون',
];

const integerToArabicWords = (value: number): string => {
  const number = Math.floor(Math.abs(value));
  if (number === 0) return arabicOnes[0];

  const hundreds = [
    '',
    'مئة',
    'مئتان',
    'ثلاثمئة',
    'أربعمئة',
    'خمسمئة',
    'ستمئة',
    'سبعمئة',
    'ثمانمئة',
    'تسعمئة',
  ];
  const scales = ['', 'ألف', 'مليون', 'مليار'];
  const scaleDuals = ['', 'ألفان', 'مليونان', 'ملياران'];
  const scalePlurals = ['', 'آلاف', 'ملايين', 'مليارات'];
  const parts: string[] = [];
  let remainder = number;
  let scaleIndex = 0;

  while (remainder > 0 && scaleIndex < scales.length) {
    const group = remainder % 1000;
    if (group > 0) {
      const groupParts: string[] = [];
      const hundred = Math.floor(group / 100);
      const rest = group % 100;
      if (hundred > 0) groupParts.push(hundreds[hundred]);
      if (rest > 0) {
        const words =
          rest < 20
            ? arabicOnes[rest]
            : rest % 10 === 0
              ? arabicTens[Math.floor(rest / 10)]
              : `${arabicOnes[rest % 10]} و ${arabicTens[Math.floor(rest / 10)]}`;
        groupParts.push(words);
      }
      let groupText = groupParts.join(' و ');
      if (scaleIndex > 0) {
        const scaleName = scales[scaleIndex];
        const scaleText =
          group === 1
            ? scaleName
            : group === 2
              ? scaleDuals[scaleIndex]
              : group < 11
                ? `${arabicOnes[group]} ${scalePlurals[scaleIndex]}`
                : `${groupText} ${scaleName}`;
        groupText = scaleText;
      }
      parts.unshift(groupText);
    }
    remainder = Math.floor(remainder / 1000);
    scaleIndex += 1;
  }

  return parts.join(' و ');
};

const integerToEnglishWords = (value: number): string => {
  const ones = [
    'zero',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
    'thirteen',
    'fourteen',
    'fifteen',
    'sixteen',
    'seventeen',
    'eighteen',
    'nineteen',
  ];
  const tens = [
    '',
    '',
    'twenty',
    'thirty',
    'forty',
    'fifty',
    'sixty',
    'seventy',
    'eighty',
    'ninety',
  ];
  const scales = ['', 'thousand', 'million', 'billion'];
  const underThousand = (number: number): string => {
    const words: string[] = [];
    const hundreds = Math.floor(number / 100);
    const remainder = number % 100;
    if (hundreds > 0) words.push(`${ones[hundreds]} hundred`);
    if (remainder > 0) {
      words.push(
        remainder < 20
          ? ones[remainder]
          : `${tens[Math.floor(remainder / 10)]}${
              remainder % 10 ? `-${ones[remainder % 10]}` : ''
            }`
      );
    }
    return words.join(' ');
  };
  const integer = Math.floor(Math.abs(value));
  if (integer === 0) return ones[0];
  const parts: string[] = [];
  let remainder = integer;
  let scaleIndex = 0;
  while (remainder > 0 && scaleIndex < scales.length) {
    const group = remainder % 1000;
    if (group > 0) {
      parts.unshift(
        `${underThousand(group)}${scales[scaleIndex] ? ` ${scales[scaleIndex]}` : ''}`
      );
    }
    remainder = Math.floor(remainder / 1000);
    scaleIndex += 1;
  }
  return parts.join(' ');
};

export const formatAmountInWords = (
  amount: number,
  currencySymbol: string,
  arabic: boolean
) => {
  const fixedAmount = Math.abs(amount).toFixed(2).split('.');
  const wholeAmount = Number(fixedAmount[0]);
  const minorAmount = Number(fixedAmount[1]);
  if (!arabic) {
    const currencyName =
      currencySymbol === '$' ? 'US dollar(s)' : 'Syrian pound(s)';
    const minorName = currencySymbol === '$' ? 'cent(s)' : 'piaster(s)';
    const minorText =
      minorAmount > 0
        ? ` and ${integerToEnglishWords(minorAmount)} ${minorName}`
        : '';
    return `${integerToEnglishWords(wholeAmount)} ${currencyName}${minorText} only`;
  }
  const currencyName = currencySymbol === '$' ? 'دولار أمريكي' : 'ليرة سورية';
  const minorName = currencySymbol === '$' ? 'سنت' : 'قرش';
  const minorText =
    minorAmount > 0
      ? ` و ${integerToArabicWords(minorAmount)} ${minorName}`
      : '';
  return `${integerToArabicWords(wholeAmount)} ${currencyName}${minorText} فقط لا غير`;
};
