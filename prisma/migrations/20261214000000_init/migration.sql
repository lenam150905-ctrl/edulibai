BEGIN TRY

BEGIN TRAN;

-- CreateSchema
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = N'dbo') EXEC sp_executesql N'CREATE SCHEMA [dbo];';

-- CreateTable
CREATE TABLE [dbo].[AccessRequest] (
    [AccessRequestId] BIGINT NOT NULL IDENTITY(1,1),
    [DocumentId] BIGINT NOT NULL,
    [RequesterSchoolId] BIGINT NOT NULL,
    [RequesterUserId] BIGINT NOT NULL,
    [OwnerSchoolId] BIGINT NOT NULL,
    [Reason] NVARCHAR(1000),
    [Status] VARCHAR(20) NOT NULL CONSTRAINT [DF_AccessRequest_Status] DEFAULT 'PENDING',
    [ReviewedBy] BIGINT,
    [ReviewedAt] DATETIME2,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_AccessRequest_CreatedAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_AccessRequest] PRIMARY KEY CLUSTERED ([AccessRequestId])
);

-- CreateTable
CREATE TABLE [dbo].[Author] (
    [AuthorId] BIGINT NOT NULL IDENTITY(1,1),
    [AuthorCode] VARCHAR(8),
    [FullName] NVARCHAR(150) NOT NULL,
    [Biography] NVARCHAR(max),
    CONSTRAINT [PK_Author] PRIMARY KEY CLUSTERED ([AuthorId]),
    CONSTRAINT [UQ_Author_AuthorCode] UNIQUE NONCLUSTERED ([AuthorCode])
);

-- CreateTable
CREATE TABLE [dbo].[Category] (
    [CategoryId] BIGINT NOT NULL IDENTITY(1,1),
    [CategoryCode] VARCHAR(8),
    [SchoolId] BIGINT,
    [ParentCategoryId] BIGINT,
    [CategoryName] NVARCHAR(150) NOT NULL,
    [Description] NVARCHAR(500),
    [IsActive] BIT NOT NULL CONSTRAINT [DF_Category_IsActive] DEFAULT 1,
    CONSTRAINT [PK_Category] PRIMARY KEY CLUSTERED ([CategoryId]),
    CONSTRAINT [UQ_Category_CategoryCode] UNIQUE NONCLUSTERED ([CategoryCode])
);

-- CreateTable
CREATE TABLE [dbo].[Collection] (
    [CollectionId] BIGINT NOT NULL IDENTITY(1,1),
    [CollectionCode] VARCHAR(8),
    [UserId] BIGINT NOT NULL,
    [SchoolId] BIGINT NOT NULL,
    [CollectionName] NVARCHAR(150) NOT NULL,
    [Description] NVARCHAR(500),
    [IsPublic] BIT NOT NULL CONSTRAINT [DF_Collection_IsPublic] DEFAULT 0,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_Collection_CreatedAt] DEFAULT sysdatetime(),
    [UpdatedAt] DATETIME2,
    CONSTRAINT [PK_Collection] PRIMARY KEY CLUSTERED ([CollectionId]),
    CONSTRAINT [UQ_Collection_Code] UNIQUE NONCLUSTERED ([CollectionCode])
);

-- CreateTable
CREATE TABLE [dbo].[CollectionDocument] (
    [CollectionId] BIGINT NOT NULL,
    [DocumentId] BIGINT NOT NULL,
    [AddedAt] DATETIME2 NOT NULL CONSTRAINT [DF_CollectionDocument_AddedAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_CollectionDocument] PRIMARY KEY CLUSTERED ([CollectionId],[DocumentId])
);

-- CreateTable
CREATE TABLE [dbo].[Conversation] (
    [ConversationId] BIGINT NOT NULL IDENTITY(1,1),
    [UserId] BIGINT NOT NULL,
    [SchoolId] BIGINT NOT NULL,
    [Title] NVARCHAR(200),
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_Conversation_CreatedAt] DEFAULT sysdatetime(),
    [UpdatedAt] DATETIME2,
    CONSTRAINT [PK_Conversation] PRIMARY KEY CLUSTERED ([ConversationId])
);

-- CreateTable
CREATE TABLE [dbo].[ConversationMessage] (
    [MessageId] BIGINT NOT NULL IDENTITY(1,1),
    [ConversationId] BIGINT NOT NULL,
    [Role] VARCHAR(20) NOT NULL,
    [Content] NVARCHAR(max) NOT NULL,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_ConversationMessage_CreatedAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_ConversationMessage] PRIMARY KEY CLUSTERED ([MessageId])
);

-- CreateTable
CREATE TABLE [dbo].[Document] (
    [DocumentId] BIGINT NOT NULL IDENTITY(1,1),
    [DocumentCode] VARCHAR(8),
    [SchoolId] BIGINT NOT NULL,
    [DocumentTypeId] BIGINT NOT NULL,
    [Title] NVARCHAR(300) NOT NULL,
    [Description] NVARCHAR(max),
    [ISBN] VARCHAR(30),
    [Publisher] NVARCHAR(200),
    [PublicationYear] SMALLINT,
    [LanguageCode] VARCHAR(10),
    [PageCount] INT,
    [CoverImageUrl] VARCHAR(500),
    [OwnerUserId] BIGINT NOT NULL,
    [Status] VARCHAR(20) NOT NULL CONSTRAINT [DF_Document_Status] DEFAULT 'ACTIVE',
    [Visibility] VARCHAR(20) NOT NULL CONSTRAINT [DF_Document_Visibility] DEFAULT 'SCHOOL',
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_Document_CreatedAt] DEFAULT sysdatetime(),
    [UpdatedAt] DATETIME2,
    CONSTRAINT [PK_Document] PRIMARY KEY CLUSTERED ([DocumentId]),
    CONSTRAINT [UQ_Document_DocumentCode] UNIQUE NONCLUSTERED ([DocumentCode])
);

-- CreateTable
CREATE TABLE [dbo].[DocumentAccess] (
    [DocumentAccessId] BIGINT NOT NULL IDENTITY(1,1),
    [DocumentId] BIGINT NOT NULL,
    [SchoolId] BIGINT,
    [UserId] BIGINT,
    [LicenseId] BIGINT,
    [AccessType] VARCHAR(30) NOT NULL,
    [GrantedBy] BIGINT NOT NULL,
    [GrantedAt] DATETIME2 NOT NULL CONSTRAINT [DF_DocumentAccess_GrantedAt] DEFAULT sysdatetime(),
    [ExpiredAt] DATETIME2,
    [IsActive] BIT NOT NULL CONSTRAINT [DF_DocumentAccess_IsActive] DEFAULT 1,
    CONSTRAINT [PK_DocumentAccess] PRIMARY KEY CLUSTERED ([DocumentAccessId])
);

-- CreateTable
CREATE TABLE [dbo].[DocumentAuthor] (
    [DocumentId] BIGINT NOT NULL,
    [AuthorId] BIGINT NOT NULL,
    [AuthorOrder] INT NOT NULL CONSTRAINT [DF_DocumentAuthor_AuthorOrder] DEFAULT 1,
    CONSTRAINT [PK_DocumentAuthor] PRIMARY KEY CLUSTERED ([DocumentId],[AuthorId])
);

-- CreateTable
CREATE TABLE [dbo].[DocumentChunk] (
    [ChunkId] BIGINT NOT NULL IDENTITY(1,1),
    [DocumentId] BIGINT NOT NULL,
    [DocumentVersionId] BIGINT,
    [ChunkIndex] INT NOT NULL,
    [Content] NVARCHAR(max) NOT NULL,
    [PageNumber] INT,
    [StartPosition] INT,
    [EndPosition] INT,
    [TokenCount] INT,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_DocumentChunk_CreatedAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_DocumentChunk] PRIMARY KEY CLUSTERED ([ChunkId]),
    CONSTRAINT [UQ_DocumentChunk_Index] UNIQUE NONCLUSTERED ([DocumentId],[DocumentVersionId],[ChunkIndex])
);

-- CreateTable
CREATE TABLE [dbo].[DocumentFile] (
    [DocumentFileId] BIGINT NOT NULL IDENTITY(1,1),
    [DocumentId] BIGINT NOT NULL,
    [FileName] NVARCHAR(255) NOT NULL,
    [StorageKey] VARCHAR(500) NOT NULL,
    [FileExtension] VARCHAR(20) NOT NULL,
    [MimeType] VARCHAR(100),
    [FileSizeBytes] BIGINT,
    [Checksum] VARCHAR(128),
    [UploadedBy] BIGINT NOT NULL,
    [UploadedAt] DATETIME2 NOT NULL CONSTRAINT [DF_DocumentFile_UploadedAt] DEFAULT sysdatetime(),
    [IsActive] BIT NOT NULL CONSTRAINT [DF_DocumentFile_IsActive] DEFAULT 1,
    CONSTRAINT [PK_DocumentFile] PRIMARY KEY CLUSTERED ([DocumentFileId])
);

-- CreateTable
CREATE TABLE [dbo].[DocumentProcessing] (
    [ProcessingId] BIGINT NOT NULL IDENTITY(1,1),
    [DocumentId] BIGINT NOT NULL,
    [DocumentVersionId] BIGINT,
    [Status] VARCHAR(20) NOT NULL CONSTRAINT [DF_DocumentProcessing_Status] DEFAULT 'PENDING',
    [CurrentStep] VARCHAR(30),
    [ErrorMessage] NVARCHAR(2000),
    [StartedAt] DATETIME2,
    [CompletedAt] DATETIME2,
    [RetryCount] INT NOT NULL CONSTRAINT [DF_DocumentProcessing_RetryCount] DEFAULT 0,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_DocumentProcessing_CreatedAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_DocumentProcessing] PRIMARY KEY CLUSTERED ([ProcessingId])
);

-- CreateTable
CREATE TABLE [dbo].[DocumentTag] (
    [DocumentId] BIGINT NOT NULL,
    [TagId] BIGINT NOT NULL,
    CONSTRAINT [PK_DocumentTag] PRIMARY KEY CLUSTERED ([DocumentId],[TagId])
);

-- CreateTable
CREATE TABLE [dbo].[DocumentType] (
    [DocumentTypeId] BIGINT NOT NULL IDENTITY(1,1),
    [TypeCode] VARCHAR(30) NOT NULL,
    [TypeName] NVARCHAR(100) NOT NULL,
    [Description] NVARCHAR(500),
    [IsActive] BIT NOT NULL CONSTRAINT [DF_DocumentType_IsActive] DEFAULT 1,
    CONSTRAINT [PK_DocumentType] PRIMARY KEY CLUSTERED ([DocumentTypeId]),
    CONSTRAINT [UQ_DocumentType_TypeCode] UNIQUE NONCLUSTERED ([TypeCode])
);

-- CreateTable
CREATE TABLE [dbo].[DocumentVersion] (
    [DocumentVersionId] BIGINT NOT NULL IDENTITY(1,1),
    [DocumentId] BIGINT NOT NULL,
    [VersionNumber] INT NOT NULL,
    [DocumentFileId] BIGINT NOT NULL,
    [ChangeNote] NVARCHAR(500),
    [CreatedBy] BIGINT NOT NULL,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_DocumentVersion_CreatedAt] DEFAULT sysdatetime(),
    [IsCurrent] BIT NOT NULL CONSTRAINT [DF_DocumentVersion_IsCurrent] DEFAULT 1,
    CONSTRAINT [PK_DocumentVersion] PRIMARY KEY CLUSTERED ([DocumentVersionId]),
    CONSTRAINT [UQ_DocumentVersion_DocumentVersion] UNIQUE NONCLUSTERED ([DocumentId],[VersionNumber])
);

-- CreateTable
CREATE TABLE [dbo].[DownloadHistory] (
    [DownloadHistoryId] BIGINT NOT NULL IDENTITY(1,1),
    [UserId] BIGINT NOT NULL,
    [DocumentId] BIGINT NOT NULL,
    [DocumentFileId] BIGINT NOT NULL,
    [DownloadedAt] DATETIME2 NOT NULL CONSTRAINT [DF_DownloadHistory_DownloadedAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_DownloadHistory] PRIMARY KEY CLUSTERED ([DownloadHistoryId])
);

-- CreateTable
CREATE TABLE [dbo].[Embedding] (
    [EmbeddingId] BIGINT NOT NULL IDENTITY(1,1),
    [ChunkId] BIGINT NOT NULL,
    [ModelName] VARCHAR(100) NOT NULL,
    [Dimension] INT NOT NULL,
    [VectorData] VARBINARY(max) NOT NULL,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_Embedding_CreatedAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_Embedding] PRIMARY KEY CLUSTERED ([EmbeddingId]),
    CONSTRAINT [UQ_Embedding_Chunk_Model] UNIQUE NONCLUSTERED ([ChunkId],[ModelName])
);

-- CreateTable
CREATE TABLE [dbo].[Favorite] (
    [UserId] BIGINT NOT NULL,
    [DocumentId] BIGINT NOT NULL,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_Favorite_CreatedAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_Favorite] PRIMARY KEY CLUSTERED ([UserId],[DocumentId])
);

-- CreateTable
CREATE TABLE [dbo].[License] (
    [LicenseId] BIGINT NOT NULL IDENTITY(1,1),
    [LicenseCode] VARCHAR(30) NOT NULL,
    [LicenseName] NVARCHAR(100) NOT NULL,
    [LicenseType] VARCHAR(30) NOT NULL,
    [Description] NVARCHAR(500),
    [CanView] BIT NOT NULL CONSTRAINT [DF_License_CanView] DEFAULT 1,
    [CanDownload] BIT NOT NULL CONSTRAINT [DF_License_CanDownload] DEFAULT 0,
    [CanShare] BIT NOT NULL CONSTRAINT [DF_License_CanShare] DEFAULT 0,
    [CanUseForRAG] BIT NOT NULL CONSTRAINT [DF_License_CanUseForRAG] DEFAULT 0,
    [IsActive] BIT NOT NULL CONSTRAINT [DF_License_IsActive] DEFAULT 1,
    CONSTRAINT [PK_License] PRIMARY KEY CLUSTERED ([LicenseId]),
    CONSTRAINT [UQ_License_Code] UNIQUE NONCLUSTERED ([LicenseCode])
);

-- CreateTable
CREATE TABLE [dbo].[MessageSource] (
    [MessageSourceId] BIGINT NOT NULL IDENTITY(1,1),
    [MessageId] BIGINT NOT NULL,
    [ChunkId] BIGINT NOT NULL,
    [DocumentId] BIGINT NOT NULL,
    [PageNumber] INT,
    [SourceRank] INT,
    [Score] DECIMAL(18,8),
    [CitationText] NVARCHAR(1000),
    CONSTRAINT [PK_MessageSource] PRIMARY KEY CLUSTERED ([MessageSourceId])
);

-- CreateTable
CREATE TABLE [dbo].[Permission] (
    [PermissionId] BIGINT NOT NULL IDENTITY(1,1),
    [PermissionCode] VARCHAR(50) NOT NULL,
    [PermissionName] NVARCHAR(100) NOT NULL,
    [Description] NVARCHAR(500),
    CONSTRAINT [PK_Permission] PRIMARY KEY CLUSTERED ([PermissionId]),
    CONSTRAINT [UQ_Permission_Code] UNIQUE NONCLUSTERED ([PermissionCode])
);

-- CreateTable
CREATE TABLE [dbo].[ReadingHistory] (
    [ReadingHistoryId] BIGINT NOT NULL IDENTITY(1,1),
    [UserId] BIGINT NOT NULL,
    [DocumentId] BIGINT NOT NULL,
    [LastPage] INT,
    [ProgressPercent] DECIMAL(5,2),
    [LastReadAt] DATETIME2 NOT NULL CONSTRAINT [DF_ReadingHistory_LastReadAt] DEFAULT sysdatetime(),
    CONSTRAINT [PK_ReadingHistory] PRIMARY KEY CLUSTERED ([ReadingHistoryId]),
    CONSTRAINT [UQ_ReadingHistory_UserDocument] UNIQUE NONCLUSTERED ([UserId],[DocumentId])
);

-- CreateTable
CREATE TABLE [dbo].[Role] (
    [RoleId] BIGINT NOT NULL IDENTITY(1,1),
    [RoleCode] VARCHAR(30) NOT NULL,
    [RoleName] NVARCHAR(100) NOT NULL,
    [Description] NVARCHAR(500),
    CONSTRAINT [PK_Role] PRIMARY KEY CLUSTERED ([RoleId]),
    CONSTRAINT [UQ_Role_RoleCode] UNIQUE NONCLUSTERED ([RoleCode])
);

-- CreateTable
CREATE TABLE [dbo].[RolePermission] (
    [RoleId] BIGINT NOT NULL,
    [PermissionId] BIGINT NOT NULL,
    CONSTRAINT [PK_RolePermission] PRIMARY KEY CLUSTERED ([RoleId],[PermissionId])
);

-- CreateTable
CREATE TABLE [dbo].[School] (
    [SchoolId] BIGINT NOT NULL IDENTITY(1,1),
    [SchoolCode] VARCHAR(8),
    [SchoolName] NVARCHAR(200) NOT NULL,
    [Address] NVARCHAR(300),
    [Email] VARCHAR(100),
    [Phone] VARCHAR(20),
    [IsActive] BIT NOT NULL CONSTRAINT [DF_School_IsActive] DEFAULT 1,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_School_CreatedAt] DEFAULT sysdatetime(),
    [UpdatedAt] DATETIME2,
    CONSTRAINT [PK_School] PRIMARY KEY CLUSTERED ([SchoolId]),
    CONSTRAINT [UQ_School_SchoolCode] UNIQUE NONCLUSTERED ([SchoolCode])
);

-- CreateTable
CREATE TABLE [dbo].[Tag] (
    [TagId] BIGINT NOT NULL IDENTITY(1,1),
    [TagCode] VARCHAR(8),
    [SchoolId] BIGINT,
    [TagName] NVARCHAR(100) NOT NULL,
    CONSTRAINT [PK_Tag] PRIMARY KEY CLUSTERED ([TagId]),
    CONSTRAINT [UQ_Tag_TagCode] UNIQUE NONCLUSTERED ([TagCode])
);

-- CreateTable
CREATE TABLE [dbo].[User] (
    [UserId] BIGINT NOT NULL IDENTITY(1,1),
    [UserCode] VARCHAR(8),
    [SchoolId] BIGINT,
    [Username] VARCHAR(30) NOT NULL,
    [Email] VARCHAR(100),
    [PasswordHash] VARCHAR(255) NOT NULL,
    [FullName] NVARCHAR(25) NOT NULL,
    [AvatarUrl] VARCHAR(500),
    [IsActive] BIT NOT NULL CONSTRAINT [DF_User_IsActive] DEFAULT 1,
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_User_CreatedAt] DEFAULT sysdatetime(),
    [UpdatedAt] DATETIME2,
    [LastLoginAt] DATETIME2,
    CONSTRAINT [PK_User] PRIMARY KEY CLUSTERED ([UserId]),
    CONSTRAINT [UQ_User_UserCode] UNIQUE NONCLUSTERED ([UserCode]),
    CONSTRAINT [UQ_User_Username] UNIQUE NONCLUSTERED ([Username]),
    CONSTRAINT [UQ_User_Email] UNIQUE NONCLUSTERED ([Email])
);

-- CreateTable
CREATE TABLE [dbo].[UserRole] (
    [UserId] BIGINT NOT NULL,
    [RoleId] BIGINT NOT NULL,
    CONSTRAINT [PK_UserRole] PRIMARY KEY CLUSTERED ([UserId],[RoleId])
);

-- CreateTable
CREATE TABLE [dbo].[Notification] (
    [NotificationId] BIGINT NOT NULL IDENTITY(1,1),
    [UserId] BIGINT,
    [SchoolId] BIGINT,
    [Title] NVARCHAR(200) NOT NULL,
    [Message] NVARCHAR(max) NOT NULL,
    [Type] VARCHAR(30) NOT NULL CONSTRAINT [Notification_Type_df] DEFAULT 'INFO',
    [IsRead] BIT NOT NULL CONSTRAINT [Notification_IsRead_df] DEFAULT 0,
    [Link] VARCHAR(500),
    [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [Notification_CreatedAt_df] DEFAULT sysdatetime(),
    CONSTRAINT [PK_Notification] PRIMARY KEY CLUSTERED ([NotificationId])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_AccessRequest_Document_Status] ON [dbo].[AccessRequest]([DocumentId], [Status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_AccessRequest_RequesterSchool_Status] ON [dbo].[AccessRequest]([RequesterSchoolId], [Status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Category_SchoolId_Parent] ON [dbo].[Category]([SchoolId], [ParentCategoryId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Collection_UserId] ON [dbo].[Collection]([UserId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_CollectionDocument_DocumentId] ON [dbo].[CollectionDocument]([DocumentId], [CollectionId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Conversation_User_Updated] ON [dbo].[Conversation]([UserId], [UpdatedAt] DESC);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_ConversationMessage_Conversation_Created] ON [dbo].[ConversationMessage]([ConversationId], [CreatedAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Document_OwnerUserId] ON [dbo].[Document]([OwnerUserId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Document_SchoolId_Status] ON [dbo].[Document]([SchoolId], [Status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Document_Title] ON [dbo].[Document]([Title]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentAccess_DocumentId] ON [dbo].[DocumentAccess]([DocumentId], [IsActive]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentAccess_SchoolId] ON [dbo].[DocumentAccess]([SchoolId], [IsActive]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentAccess_UserId] ON [dbo].[DocumentAccess]([UserId], [IsActive]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentAuthor_AuthorId] ON [dbo].[DocumentAuthor]([AuthorId], [DocumentId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentChunk_Document_Index] ON [dbo].[DocumentChunk]([DocumentId], [ChunkIndex]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentChunk_Version] ON [dbo].[DocumentChunk]([DocumentVersionId], [ChunkIndex]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentFile_DocumentId] ON [dbo].[DocumentFile]([DocumentId], [IsActive]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentProcessing_Document_Status] ON [dbo].[DocumentProcessing]([DocumentId], [Status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentTag_TagId] ON [dbo].[DocumentTag]([TagId], [DocumentId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentType_TypeCode] ON [dbo].[DocumentType]([TypeCode]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DocumentVersion_DocumentId_Current] ON [dbo].[DocumentVersion]([DocumentId], [IsCurrent]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DownloadHistory_Document_Date] ON [dbo].[DownloadHistory]([DocumentId], [DownloadedAt] DESC);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_DownloadHistory_User_Date] ON [dbo].[DownloadHistory]([UserId], [DownloadedAt] DESC);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Embedding_ChunkId] ON [dbo].[Embedding]([ChunkId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Favorite_DocumentId] ON [dbo].[Favorite]([DocumentId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_MessageSource_Message_Rank] ON [dbo].[MessageSource]([MessageId], [SourceRank]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_ReadingHistory_User_LastRead] ON [dbo].[ReadingHistory]([UserId], [LastReadAt] DESC);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Tag_SchoolId] ON [dbo].[Tag]([SchoolId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_User_SchoolId] ON [dbo].[User]([SchoolId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Notification_User_Read] ON [dbo].[Notification]([UserId], [IsRead]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Notification_School] ON [dbo].[Notification]([SchoolId]);

-- AddForeignKey
ALTER TABLE [dbo].[AccessRequest] ADD CONSTRAINT [FK_AccessRequest_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AccessRequest] ADD CONSTRAINT [FK_AccessRequest_OwnerSchool] FOREIGN KEY ([OwnerSchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AccessRequest] ADD CONSTRAINT [FK_AccessRequest_RequesterSchool] FOREIGN KEY ([RequesterSchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AccessRequest] ADD CONSTRAINT [FK_AccessRequest_RequesterUser] FOREIGN KEY ([RequesterUserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AccessRequest] ADD CONSTRAINT [FK_AccessRequest_Reviewer] FOREIGN KEY ([ReviewedBy]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Category] ADD CONSTRAINT [FK_Category_Parent] FOREIGN KEY ([ParentCategoryId]) REFERENCES [dbo].[Category]([CategoryId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Category] ADD CONSTRAINT [FK_Category_School] FOREIGN KEY ([SchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Collection] ADD CONSTRAINT [FK_Collection_School] FOREIGN KEY ([SchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Collection] ADD CONSTRAINT [FK_Collection_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[CollectionDocument] ADD CONSTRAINT [FK_CollectionDocument_Collection] FOREIGN KEY ([CollectionId]) REFERENCES [dbo].[Collection]([CollectionId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[CollectionDocument] ADD CONSTRAINT [FK_CollectionDocument_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Conversation] ADD CONSTRAINT [FK_Conversation_School] FOREIGN KEY ([SchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Conversation] ADD CONSTRAINT [FK_Conversation_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[ConversationMessage] ADD CONSTRAINT [FK_ConversationMessage_Conversation] FOREIGN KEY ([ConversationId]) REFERENCES [dbo].[Conversation]([ConversationId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Document] ADD CONSTRAINT [FK_Document_Owner] FOREIGN KEY ([OwnerUserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Document] ADD CONSTRAINT [FK_Document_School] FOREIGN KEY ([SchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Document] ADD CONSTRAINT [FK_Document_Type] FOREIGN KEY ([DocumentTypeId]) REFERENCES [dbo].[DocumentType]([DocumentTypeId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentAccess] ADD CONSTRAINT [FK_DocumentAccess_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentAccess] ADD CONSTRAINT [FK_DocumentAccess_GrantedBy] FOREIGN KEY ([GrantedBy]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentAccess] ADD CONSTRAINT [FK_DocumentAccess_License] FOREIGN KEY ([LicenseId]) REFERENCES [dbo].[License]([LicenseId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentAccess] ADD CONSTRAINT [FK_DocumentAccess_School] FOREIGN KEY ([SchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentAccess] ADD CONSTRAINT [FK_DocumentAccess_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentAuthor] ADD CONSTRAINT [FK_DocumentAuthor_Author] FOREIGN KEY ([AuthorId]) REFERENCES [dbo].[Author]([AuthorId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentAuthor] ADD CONSTRAINT [FK_DocumentAuthor_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentChunk] ADD CONSTRAINT [FK_DocumentChunk_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentChunk] ADD CONSTRAINT [FK_DocumentChunk_Version] FOREIGN KEY ([DocumentVersionId]) REFERENCES [dbo].[DocumentVersion]([DocumentVersionId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentFile] ADD CONSTRAINT [FK_DocumentFile_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentFile] ADD CONSTRAINT [FK_DocumentFile_User] FOREIGN KEY ([UploadedBy]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentProcessing] ADD CONSTRAINT [FK_DocumentProcessing_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentProcessing] ADD CONSTRAINT [FK_DocumentProcessing_Version] FOREIGN KEY ([DocumentVersionId]) REFERENCES [dbo].[DocumentVersion]([DocumentVersionId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentTag] ADD CONSTRAINT [FK_DocumentTag_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentTag] ADD CONSTRAINT [FK_DocumentTag_Tag] FOREIGN KEY ([TagId]) REFERENCES [dbo].[Tag]([TagId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentVersion] ADD CONSTRAINT [FK_DocumentVersion_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentVersion] ADD CONSTRAINT [FK_DocumentVersion_File] FOREIGN KEY ([DocumentFileId]) REFERENCES [dbo].[DocumentFile]([DocumentFileId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DocumentVersion] ADD CONSTRAINT [FK_DocumentVersion_User] FOREIGN KEY ([CreatedBy]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DownloadHistory] ADD CONSTRAINT [FK_DownloadHistory_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DownloadHistory] ADD CONSTRAINT [FK_DownloadHistory_File] FOREIGN KEY ([DocumentFileId]) REFERENCES [dbo].[DocumentFile]([DocumentFileId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DownloadHistory] ADD CONSTRAINT [FK_DownloadHistory_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Embedding] ADD CONSTRAINT [FK_Embedding_Chunk] FOREIGN KEY ([ChunkId]) REFERENCES [dbo].[DocumentChunk]([ChunkId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Favorite] ADD CONSTRAINT [FK_Favorite_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Favorite] ADD CONSTRAINT [FK_Favorite_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MessageSource] ADD CONSTRAINT [FK_MessageSource_Chunk] FOREIGN KEY ([ChunkId]) REFERENCES [dbo].[DocumentChunk]([ChunkId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MessageSource] ADD CONSTRAINT [FK_MessageSource_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MessageSource] ADD CONSTRAINT [FK_MessageSource_Message] FOREIGN KEY ([MessageId]) REFERENCES [dbo].[ConversationMessage]([MessageId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[ReadingHistory] ADD CONSTRAINT [FK_ReadingHistory_Document] FOREIGN KEY ([DocumentId]) REFERENCES [dbo].[Document]([DocumentId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[ReadingHistory] ADD CONSTRAINT [FK_ReadingHistory_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[RolePermission] ADD CONSTRAINT [FK_RolePermission_Permission] FOREIGN KEY ([PermissionId]) REFERENCES [dbo].[Permission]([PermissionId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[RolePermission] ADD CONSTRAINT [FK_RolePermission_Role] FOREIGN KEY ([RoleId]) REFERENCES [dbo].[Role]([RoleId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Tag] ADD CONSTRAINT [FK_Tag_School] FOREIGN KEY ([SchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[User] ADD CONSTRAINT [FK_User_School] FOREIGN KEY ([SchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[UserRole] ADD CONSTRAINT [FK_UserRole_Role] FOREIGN KEY ([RoleId]) REFERENCES [dbo].[Role]([RoleId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[UserRole] ADD CONSTRAINT [FK_UserRole_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Notification] ADD CONSTRAINT [FK_Notification_School] FOREIGN KEY ([SchoolId]) REFERENCES [dbo].[School]([SchoolId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Notification] ADD CONSTRAINT [FK_Notification_User] FOREIGN KEY ([UserId]) REFERENCES [dbo].[User]([UserId]) ON DELETE CASCADE ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

