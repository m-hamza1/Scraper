// Cleaner service
// backend/services/cleanerService.js

// Clean and normalize data based on type
export const cleanData = (value, type) => {
    if (!value) return null;

    switch (type) {
        case 'name':
            return cleanName(value);
        case 'phone':
            return cleanPhone(value);
        case 'email':
            return cleanEmail(value);
        case 'company':
            return cleanCompany(value);
        case 'address':
            return cleanAddress(value);
        default:
            return value.trim();
    }
};

// Clean name
const cleanName = (name) => {
    // Remove extra spaces
    let cleaned = name.replace(/\s+/g, ' ').trim();

    // Remove common prefixes/suffixes
    cleaned = cleaned.replace(/^(mr\.?|mrs\.?|ms\.?|dr\.?|prof\.?)\s*/i, '');

    // Capitalize properly
    cleaned = cleaned.split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');

    // Remove non-alphabetic characters except spaces
    cleaned = cleaned.replace(/[^a-zA-Z\s]/g, '');

    return cleaned || null;
};

// Clean phone number
const cleanPhone = (phone) => {
    // Remove all non-numeric characters except +
    let cleaned = phone.replace(/[^\d+]/g, '');

    // Ensure proper format
    if (cleaned.length < 7) return null;

    // Format the number
    if (cleaned.startsWith('+')) {
        return cleaned;
    } else if (cleaned.length === 10) {
        return `+${cleaned}`;
    } else if (cleaned.length === 11) {
        return `+${cleaned}`;
    }

    return cleaned;
};

// Clean email
const cleanEmail = (email) => {
    return email.toLowerCase().trim();
};

// Clean company name
const cleanCompany = (company) => {
    let cleaned = company.replace(/\s+/g, ' ').trim();

    // Remove common noise words at the beginning
    cleaned = cleaned.replace(/^(company|organization|corp|inc|ltd|llc|pvt)[\s:]+/i, '');

    // Capitalize first letter of each word
    cleaned = cleaned.split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');

    return cleaned || null;
};

// Clean address
const cleanAddress = (address) => {
    let cleaned = address.replace(/\s+/g, ' ').trim();

    // Capitalize properly
    cleaned = cleaned.split(' ')
        .map(word => {
            if (word.length <= 2) return word.toUpperCase();
            return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        })
        .join(' ');

    return cleaned;
};

// Bulk clean data
export const bulkCleanData = async (dataArray) => {
    return dataArray.map(item => ({
        ...item,
        value: cleanData(item.value, item.type)
    })).filter(item => item.value !== null);
};

// Deduplicate data
export const deduplicateData = (dataArray, key = 'value') => {
    const seen = new Set();
    return dataArray.filter(item => {
        const value = item[key]?.toLowerCase();
        if (seen.has(value)) {
            return false;
        }
        seen.add(value);
        return true;
    });
};