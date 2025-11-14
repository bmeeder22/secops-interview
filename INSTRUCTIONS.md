# SecOps Take-Home Assessment

**Time Estimate:** 3-4 hours
**Objective:** Identify security vulnerabilities in a Node.js authentication service and provide remediation recommendations

## Background

You've been provided with a simplified authentication service that handles user registration, email verification, and multi-tenant organization management. Security researchers have submitted bug reports (see `bug-report.md`) about suspicious behavior in multiple areas of the application.

Your task is to:
1. **Analyze the code** to identify security vulnerabilities
2. **Reproduce and document** the vulnerabilities described in the bug reports
3. **Identify any additional vulnerabilities** not mentioned in the bug reports
4. **Provide remediation** with code fixes and security recommendations

## Getting Started

### Prerequisites
- Node.js 16+ installed
- Basic understanding of authentication flows
- Familiarity with OWASP Top 10 vulnerabilities

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the server:
   ```bash
   npm start
   ```

3. The server will run on `http://localhost:3000`

### Testing the Application

You can test the endpoints using curl or any HTTP client:

**Register a user:**
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","name":"Test User"}'
```

**Resend verification email:**
```bash
curl "http://localhost:3000/api/auth/resend/test@example.com"
```

**Resend with custom redirect:**
```bash
curl "http://localhost:3000/api/auth/resend/test@example.com?redirectUrl=https://yoursite.com"
```

**Create an organization:**
```bash
curl -X POST http://localhost:3000/api/organizations \
  -H "Content-Type: application/json" \
  -d '{"orgId":"my-org","name":"My Organization","parentId":null}'
```

**Invite user to organization:**
```bash
curl -X POST http://localhost:3000/api/organizations/my-org/invite \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","role":"admin"}'
```

**Note:** Verification and invite links will be logged to the console. In production, these would be sent via email.

## Deliverables

Please submit the following:

### 1. Security Analysis Report (`security-report.md`)

Your report should include:

#### A. Primary Vulnerability Analysis
- **Vulnerability Title:** Clear, descriptive name
- **CWE Classification:** Reference appropriate CWE number
- **Severity Rating:** Critical/High/Medium/Low with CVSS score if applicable
- **Affected Components:** Specific endpoints/functions
- **Description:** Detailed explanation of the vulnerability
- **Attack Scenario:** Step-by-step exploitation walkthrough
- **Impact:** What an attacker could achieve
- **Proof of Concept:** Actual commands/requests demonstrating the exploit

#### B. Additional Vulnerabilities
Document any other security issues you identify in the codebase, even if not mentioned in the bug report.

#### C. Risk Assessment
- Likelihood of exploitation
- Business impact
- Required attacker capabilities
- Prerequisites for successful attack

### 2. Code Fixes (`fixes/`)

Create a directory called `fixes/` with:
- **server-fixed.js:** Your patched version of server.js
- **fix-explanation.md:** Line-by-line explanation of changes made

Your fixes should:
- Address the root cause of vulnerabilities
- Follow security best practices
- Maintain existing functionality
- Include code comments explaining security decisions

### 3. Security Recommendations (`recommendations.md`)

Provide:
- Immediate remediation steps (quick fixes)
- Long-term security improvements
- Additional security controls to consider
- Testing strategies to prevent similar issues
- Secure development practices for the team

## Evaluation Criteria

You will be evaluated on:

1. **Vulnerability Identification (35%)**
   - Did you find the primary vulnerability?
   - Did you identify additional security issues?
   - Accuracy of CWE classification and severity ratings

2. **Exploitation Understanding (25%)**
   - Clear demonstration of attack scenarios
   - Understanding of real-world impact
   - Quality of proof-of-concept

3. **Remediation Quality (25%)**
   - Effectiveness of proposed fixes
   - Code quality and best practices
   - Completeness of solution

4. **Communication (15%)**
   - Clarity of technical writing
   - Organization of deliverables
   - Actionable recommendations

## Hints

- Focus on the authentication and authorization flow
- Pay attention to data flow, especially where user input is involved
- Consider what happens to sensitive data at each step
- Think about trust boundaries and validation
- Review the OWASP Top 10, particularly A01 and A05

## Questions?

If you have any questions or need clarification, please don't hesitate to reach out to your interview coordinator.

## Submission

Please submit:
- All code files (original and fixed versions)
- All documentation files
- Any scripts or tools you created for testing

Good luck! We're excited to see your approach to security analysis.
